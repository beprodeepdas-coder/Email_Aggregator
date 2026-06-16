// src/providers/imap/ImapProvider.ts

import { ImapFlow, ImapFlowOptions, FetchMessageObject } from "imapflow";
import {
    simpleParser,
    ParsedMail,
    AddressObject,
    Attachment as MailparserAttachment,
} from "mailparser";
import nodemailer from "nodemailer";
import { Readable } from "stream";
import mongoose from "mongoose";
import { v4 as uuidv4 } from "uuid";
import { IProfile } from "../../models/profile.model";
import Thread from "../../models/thread.model";
import Message from "../../models/message.model";
import {
    MailProvider,
    SendMailOptions,
    SyncResult,
    FetchAttachmentOptions,
} from "../interfaces/MailProvider";
import { resolveThreadKey } from "../../services/ThreadResolver";
import { decryptAppPassword } from "../../utils/encryption";
import { AttachmentService, ONE_MB } from "../../services/AttachmentService";
import { attachmentRepository } from "../../repositories/attachment.repo";
import { publishAttachmentJob } from "../../queue/publisher";

const DEFAULT_SYNC_DAYS = 90;

export class ImapProvider implements MailProvider {
    private profile: IProfile;

    constructor(profile: IProfile) {
        if (profile.provider !== "imap") {
            throw new Error(
                `ImapProvider instantiated with wrong provider type: ${profile.provider}`
            );
        }
        this.profile = profile;
    }

    // ─── Public Interface ────────────────────────────────────────────────────

    async verifyConnection(): Promise<void> {
        const client = this.buildClient();
        try {
            await client.connect();
        } finally {
            await client.logout().catch(() => {});
        }
    }

    async syncMessages(): Promise<SyncResult> {
        const client = this.buildClient();
        let synced = 0;
        let failed = 0;
        const errors: string[] = [];

        const mailboxes = ["INBOX", "Sent", "[Gmail]/Sent Mail"];

        try {
            await client.connect();

            for (const mailbox of mailboxes) {
                try {
                    await client.mailboxOpen(mailbox);
                } catch {
                    continue;
                }

                const since = this.getSinceDate();
                const uids = await client.search({ since }, { uid: true });
                if (!uids || uids.length === 0) continue;

                const BATCH_SIZE = 25;
                for (let i = 0; i < uids.length; i += BATCH_SIZE) {
                    const batch = uids.slice(i, i + BATCH_SIZE);
                    const results = await this.fetchBatch(client, batch);

                    for (const result of results) {
                        try {
                            await this.processMessage(result, mailbox);
                            synced++;
                        } catch (err) {
                            failed++;
                            errors.push(
                                `[${mailbox}] UID ${result.uid}: ${
                                    err instanceof Error
                                        ? err.message
                                        : String(err)
                                }`
                            );
                        }
                    }
                }
            }
        } finally {
            await client.logout().catch(() => {});
        }

        return {
            synced,
            failed,
            errors: errors.length > 0 ? errors : undefined,
        };
    }

    async sendMail(options: SendMailOptions): Promise<{ messageId: string }> {
        if (!this.profile.smtpConfig) {
            throw new Error(`Profile ${this.profile._id} has no smtpConfig`);
        }
        if (!this.profile.appPassword) {
            throw new Error(`Profile ${this.profile._id} has no appPassword`);
        }

        const decrypted = decryptAppPassword(this.profile.appPassword);

        const transporter = nodemailer.createTransport({
            host: this.profile.smtpConfig.host,
            port: this.profile.smtpConfig.port,
            secure: this.profile.smtpConfig.secure,
            auth: { user: this.profile.email, pass: decrypted },
            tls: { rejectUnauthorized: process.env.NODE_ENV === "production" },
            connectionTimeout: 10000,
            greetingTimeout: 5000,
            socketTimeout: 15000,
        });

        try {
            const result = await transporter.sendMail({
                from: this.profile.email,
                to: options.to.join(", "),
                cc: options.cc?.join(", "),
                bcc: options.bcc?.join(", "),
                subject: options.subject,
                text: options.bodyText,
                html: options.bodyHtml,
                inReplyTo: options.inReplyTo
                    ? `<${options.inReplyTo}>`
                    : undefined,
                references: options.references?.map((r) => `<${r}>`).join(" "),
                attachments: options.attachments?.map((a) => ({
                    filename: a.filename,
                    contentType: a.mimeType,
                    content: a.content,
                })),
            });

            const messageId = (result.messageId ?? "")
                .replace(/[<>]/g, "")
                .trim();
            if (!messageId)
                throw new Error(
                    "SMTP send succeeded but returned no message ID"
                );

            return { messageId };
        } finally {
            transporter.close();
        }
    }

    /**
     * Fetches raw attachment bytes for a pending_fetch attachment.
     * Called by attachmentJob after sync has stored metadata only.
     *
     * IMAP approach: re-open the mailbox, fetch the specific part by UID.
     * mailparser already gave us the full source during sync, so for IMAP
     * we re-fetch the message source and re-parse to extract the attachment.
     *
     * [Inference] This is the simplest correct approach for IMAP. A more
     * optimised version would use IMAP BODYSTRUCTURE to fetch only the
     * attachment part, but that requires significant additional complexity.
     */
    async fetchAttachment(options: FetchAttachmentOptions): Promise<Buffer> {
        // providerMessageId is stored as "{mailbox}:{uid}"
        const [mailbox, uidStr] = options.providerMessageId.split(":");
        const uid = Number(uidStr);

        if (!mailbox || isNaN(uid)) {
            throw new Error(
                `Cannot parse providerMessageId: ${options.providerMessageId}`
            );
        }

        const client = this.buildClient();
        try {
            await client.connect();
            await client.mailboxOpen(mailbox);

            const messages: FetchMessageObject[] = [];
            for await (const msg of client.fetch(
                String(uid),
                { source: true },
                { uid: true }
            )) {
                messages.push(msg);
            }

            if (!messages[0]?.source) {
                throw new Error(`Message UID ${uid} not found in ${mailbox}`);
            }

            const parsed = await simpleParser(messages[0].source);

            // Find the matching attachment by filename or contentId
            const match = parsed.attachments.find(
                (a) =>
                    a.filename === options.filename ||
                    (options.contentId && a.contentId === options.contentId)
            );

            if (!match?.content) {
                throw new Error(
                    `Attachment "${options.filename}" not found in message UID ${uid}`
                );
            }

            return match.content;
        } finally {
            await client.logout().catch(() => {});
        }
    }

    // ─── Private Helpers ─────────────────────────────────────────────────────

    private buildClient(): ImapFlow {
        if (!this.profile.imapConfig) {
            throw new Error(`Profile ${this.profile._id} has no imapConfig`);
        }
        if (!this.profile.appPassword) {
            throw new Error(`Profile ${this.profile._id} has no appPassword`);
        }

        const decrypted = decryptAppPassword(this.profile.appPassword);

        const options: ImapFlowOptions = {
            host: this.profile.imapConfig.host,
            port: Number(this.profile.imapConfig.port),
            secure:
                this.profile.imapConfig.secure === true ||
                (this.profile.imapConfig.secure as any) === "true",
            auth: { user: this.profile.email, pass: decrypted },
            tls: { rejectUnauthorized: process.env.NODE_ENV === "production" },
            connectionTimeout: 10000,
            greetingTimeout: 5000,
            socketTimeout: 15000,
            logger: false,
        };

        return new ImapFlow(options);
    }

    private getSinceDate(): Date {
        const days = (this.profile as any).syncDays ?? DEFAULT_SYNC_DAYS;
        const since = new Date();
        since.setDate(since.getDate() - days);
        return since;
    }

    private async fetchBatch(
        client: ImapFlow,
        uids: number[]
    ): Promise<FetchMessageObject[]> {
        const uidRange = uids.join(",");
        const messages: FetchMessageObject[] = [];
        for await (const msg of client.fetch(
            uidRange,
            { source: true },
            { uid: true }
        )) {
            messages.push(msg);
        }
        return messages;
    }

    private async processMessage(
        raw: FetchMessageObject,
        mailbox: string
    ): Promise<void> {
        if (!raw.source) {
            throw new Error("Message source missing — cannot parse");
        }

        const parsed = await this.parseRawMessage(raw.source);

        const messageId = this.extractMessageId(parsed);
        const inReplyTo = this.extractInReplyTo(parsed);
        const references = this.extractReferences(parsed);
        const threadKey = resolveThreadKey(messageId, inReplyTo, references);
        const from = this.extractAddress(parsed.from);
        const to = this.extractAddressList(parsed.to);
        const cc = this.extractAddressList(parsed.cc);
        const receivedAt = parsed.date ?? new Date();
        const profileId = this.profile._id;
        const providerMessageId = `${mailbox}:${raw.uid}`;

        const tags: string[] = [];
        if (mailbox.toLowerCase().includes("sent")) tags.push("sent");
        else tags.push("inbox");

        // Upsert message — returns the saved doc (new: true) so we have its _id
        const savedMessage = await Message.findOneAndUpdate(
            { profileId, providerMessageId },
            {
                $setOnInsert: {
                    profileId,
                    providerMessageId,
                    messageId,
                    inReplyTo,
                    references,
                    threadKey,
                    from,
                    to,
                    cc,
                    subject: parsed.subject ?? "",
                    bodyText: parsed.text ?? "",
                    bodyHtml: parsed.html || "",
                    receivedAt,
                    tags,
                },
            },
            { upsert: true, new: true }
        );

        if (!savedMessage) {
            throw new Error(`Failed to upsert message ${providerMessageId}`);
        }

        const messageObjectId = savedMessage._id as mongoose.Types.ObjectId;

        // ── Thread upsert (unchanged) ──────────────────────────────────────
        await Thread.findOneAndUpdate(
            { threadKey, profileId },
            {
                $max: { latestMessageAt: receivedAt },
                $inc: { messageCount: 1 },
                $addToSet: { participants: from.address },
                $setOnInsert: {
                    threadKey,
                    profileId,
                    subject: parsed.subject ?? "",
                },
            },
            { upsert: true, new: false }
        );

        // ── Attachment processing ──────────────────────────────────────────
        if (parsed.attachments && parsed.attachments.length > 0) {
            await this.processAttachments(
                parsed.attachments,
                profileId,
                messageObjectId,
                providerMessageId
            );
        }
    }

    /**
     * Processes all attachments on a parsed message.
     *
     * Policy (from PRD §4):
     *   - Inline (cid:) attachments + size < 1 MB  → write to disk now (stored_inline)
     *   - size >= 1 MB                              → metadata only + enqueue job
     */
    private async processAttachments(
        attachments: MailparserAttachment[],
        profileId: mongoose.Types.ObjectId,
        messageId: mongoose.Types.ObjectId,
        providerMessageId: string
    ): Promise<void> {
        for (const att of attachments) {
            const filename = att.filename ?? "unnamed";
            const mimeType = att.contentType ?? "application/octet-stream";
            const size = att.size ?? att.content?.length ?? 0;
            const contentId = att.contentId?.replace(/[<>]/g, "") ?? undefined;
            const isInline = att.contentDisposition === "inline" || !!contentId;
            const disposition: "attachment" | "inline" = isInline
                ? "inline"
                : "attachment";

            const shouldStoreNow = size < ONE_MB;

            if (shouldStoreNow && att.content) {
                // Small or inline — write to disk during sync
                try {
                    await AttachmentService.storeInline({
                        buffer: att.content,
                        profileId,
                        messageId,
                        filename,
                        mimeType,
                        size,
                        disposition,
                        contentId,
                    });
                } catch (err) {
                    // Don't fail the whole message sync over one attachment
                    console.error(
                        `[ImapProvider] Failed to store inline attachment "${filename}": ${
                            err instanceof Error ? err.message : String(err)
                        }`
                    );
                }
            } else {
                // Large — register metadata and enqueue fetch job
                try {
                    const attachmentDoc =
                        await AttachmentService.registerPendingFetch({
                            profileId,
                            messageId,
                            filename,
                            mimeType,
                            size,
                            disposition,
                            contentId,
                        });

                    await publishAttachmentJob({
                        jobId: uuidv4(),
                        attachmentId: (
                            attachmentDoc._id as mongoose.Types.ObjectId
                        ).toString(),
                        profileId: profileId.toString(),
                        messageId: messageId.toString(),
                        providerMessageId,
                        filename,
                        attempt: 1,
                        maxAttempts: 3,
                    });
                } catch (err) {
                    console.error(
                        `[ImapProvider] Failed to register pending attachment "${filename}": ${
                            err instanceof Error ? err.message : String(err)
                        }`
                    );
                }
            }
        }
    }

    private async parseRawMessage(
        source: Buffer | Readable
    ): Promise<ParsedMail> {
        return simpleParser(source);
    }

    private extractMessageId(parsed: ParsedMail): string {
        const raw = parsed.messageId;
        if (!raw || raw.trim() === "") {
            return `fallback-${this.profile.email}-${
                parsed.date?.getTime() ?? Date.now()
            }-${parsed.subject ?? ""}`;
        }
        return raw.replace(/[<>]/g, "").trim();
    }

    private extractInReplyTo(parsed: ParsedMail): string | undefined {
        const raw = parsed.inReplyTo;
        if (!raw || raw.trim() === "") return undefined;
        return raw.replace(/[<>]/g, "").trim();
    }

    private extractReferences(parsed: ParsedMail): string[] {
        const raw = (parsed as any).references;
        if (!raw) return [];

        const list: string[] = Array.isArray(raw) ? raw : raw.split(/\s+/);

        return list
            .flatMap((r: string) => {
                const trimmed = r.replace(/[<>]/g, "").trim();
                if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
                    try {
                        const parsed = JSON.parse(trimmed);
                        if (Array.isArray(parsed)) {
                            return parsed
                                .map((s: string) =>
                                    s.replace(/[<>]/g, "").trim()
                                )
                                .filter(Boolean);
                        }
                    } catch {}
                }
                return trimmed ? [trimmed] : [];
            })
            .filter(Boolean);
    }

    private extractAddress(addr: AddressObject | AddressObject[] | undefined): {
        name?: string;
        address: string;
    } {
        const obj = Array.isArray(addr) ? addr[0] : addr;
        const value = obj?.value?.[0];
        return {
            name: value?.name || undefined,
            address: value?.address ?? "unknown",
        };
    }

    private extractAddressList(
        addr: AddressObject | AddressObject[] | undefined
    ): { name?: string; address: string }[] {
        if (!addr) return [];
        const obj = Array.isArray(addr) ? addr[0] : addr;
        return (obj?.value ?? []).map((v) => ({
            name: v.name || undefined,
            address: v.address ?? "unknown",
        }));
    }
}
