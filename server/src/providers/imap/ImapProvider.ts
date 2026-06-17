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
    SyncOptions,
} from "../interfaces/MailProvider";
import { resolveThreadKey } from "../../services/ThreadResolver";
import { decryptAppPassword } from "../../utils/encryption";
import { AttachmentService, ONE_MB } from "../../services/AttachmentService";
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

    async verifyConnection(): Promise<void> {
        const client = this.buildClient();
        try {
            await client.connect();
        } finally {
            await client.logout().catch(() => {});
        }
    }

    async syncMessages(options?: SyncOptions): Promise<SyncResult> {
        const client = this.buildClient();
        let synced = 0;
        let failed = 0;
        const errors: string[] = [];

        const mailboxes = ["INBOX", "Sent", "[Gmail]/Sent Mail"];
        const profileId = this.profile._id;

        try {
            await client.connect();

            // Construct search filters conditionally
            const searchCriteria = this.buildSearchCriteria(options);

            for (const mailbox of mailboxes) {
                try {
                    await client.mailboxOpen(mailbox);
                } catch {
                    continue;
                }

                // Query for target identifiers within range limits
                const remoteUids = await client.search(searchCriteria, {
                    uid: true,
                });
                if (!remoteUids || remoteUids.length === 0) continue;

                // ── IDEMPOTENCY FILTER ──────────────────────────────────────
                // Avoid reprocessing emails that were already captured during the initial 90-day sync
                const providerMessageIds = remoteUids.map(
                    (uid) => `${mailbox}:${uid}`
                );
                const existingMessages = await Message.find(
                    {
                        profileId,
                        providerMessageId: { $in: providerMessageIds },
                    },
                    { providerMessageId: 1 }
                ).lean();

                const existingUidsSet = new Set(
                    existingMessages.map((m) =>
                        Number(m.providerMessageId.split(":")[1])
                    )
                );

                // Filter down to process only missing items
                const uidsToFetch = remoteUids.filter(
                    (uid) => !existingUidsSet.has(uid)
                );
                if (uidsToFetch.length === 0) continue;
                // ────────────────────────────────────────────────────────────

                const BATCH_SIZE = 25;
                for (let i = 0; i < uidsToFetch.length; i += BATCH_SIZE) {
                    const batch = uidsToFetch.slice(i, i + BATCH_SIZE);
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
        if (!this.profile.smtpConfig)
            throw new Error(`Profile ${this.profile._id} has no smtpConfig`);
        if (!this.profile.appPassword)
            throw new Error(`Profile ${this.profile._id} has no appPassword`);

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

    async fetchAttachment(options: FetchAttachmentOptions): Promise<Buffer> {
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

            if (!messages[0]?.source)
                throw new Error(`Message UID ${uid} not found in ${mailbox}`);

            const parsed = await simpleParser(messages[0].source);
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
        if (!this.profile.imapConfig)
            throw new Error(`Profile ${this.profile._id} has no imapConfig`);
        if (!this.profile.appPassword)
            throw new Error(`Profile ${this.profile._id} has no appPassword`);

        const decrypted = decryptAppPassword(this.profile.appPassword);
        return new ImapFlow({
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
        });
    }

    /**
     * Builds IMAP search criteria object dynamically.
     * Integrates fallback defaults for standard profile creation workflows.
     */
    private buildSearchCriteria(options?: SyncOptions) {
        const criteria: any = {};

        // 1. Setup lower bounds (Since)
        if (options?.fromDate) {
            criteria.since = new Date(options.fromDate);
        } else {
            // Default 90 days configuration flow
            const days = (this.profile as any).syncDays ?? DEFAULT_SYNC_DAYS;
            const defaultSince = new Date();
            defaultSince.setDate(defaultSince.getDate() - days);
            criteria.since = defaultSince;
        }

        // 2. Setup upper bounds (Before)
        if (options?.toDate) {
            const endDate = new Date(options.toDate);
            // IMAP "before" date criteria matches values *strictly* before day X.
            // We bump it up by 1 full day to include messages from the final custom day.
            endDate.setDate(endDate.getDate() + 1);
            criteria.before = endDate;
        }

        return criteria;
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
        if (!raw.source)
            throw new Error("Message source missing — cannot parse");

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

        const savedMessage = await Message.findOneAndUpdate(
            { profileId, messageId },
            {
                $set: {
                    providerMessageId,
                    bodyHtml: parsed.html || "",
                    bodyText: parsed.text ?? "",
                    receivedAt,
                },
                $setOnInsert: {
                    profileId,
                    inReplyTo,
                    references,
                    threadKey,
                    from,
                    to,
                    cc,
                    subject: parsed.subject ?? "",
                },
                $addToSet: {
                    tags: { $each: tags },
                },
            },
            { upsert: true, new: true }
        );

        if (!savedMessage)
            throw new Error(`Failed to upsert message ${providerMessageId}`);
        const messageObjectId = savedMessage._id as mongoose.Types.ObjectId;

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

        if (parsed.attachments && parsed.attachments.length > 0) {
            await this.processAttachments(
                parsed.attachments,
                profileId,
                messageObjectId,
                providerMessageId
            );
        }
    }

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
                    console.error(
                        `[ImapProvider] Failed to store inline attachment "${filename}": ${
                            err instanceof Error ? err.message : String(err)
                        }`
                    );
                }
            } else {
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
                        const parsedArray = JSON.parse(trimmed);
                        if (Array.isArray(parsedArray)) {
                            return parsedArray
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
