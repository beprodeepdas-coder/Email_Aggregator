import { google, gmail_v1 } from "googleapis";
import mongoose from "mongoose";
import { v4 as uuidv4 } from "uuid";
import {
    FetchAttachmentOptions,
    MailProvider,
    SendMailOptions,
    SyncOptions,
    SyncResult,
} from "../interfaces/MailProvider";
import { resolveThreadKey } from "../../services/ThreadResolver";
import { IProfile } from "../../models/profile.model";
import Message from "../../models/message.model"; // Replaced direct repository with Model to match ImapProvider semantics
import Thread from "../../models/thread.model"; // Replaced direct repository with Model to match ImapProvider semantics
import { createOAuthClient } from "../../config/google.config";
import { buildRfc2822Message } from "../../utils/mimeBuilder";
import { AttachmentService, ONE_MB } from "../../services/AttachmentService";
import { publishAttachmentJob } from "../../queue/publisher";


interface GmailAttachmentPayload {
    filename: string;
    mimeType: string;
    size: number;
    attachmentId: string;
    contentDisposition: string;
}

export class GmailProvider implements MailProvider {
    private profile: IProfile;
    private auth: InstanceType<typeof google.auth.OAuth2>;

    constructor(profile: IProfile) {
        if (profile.provider !== "gmail") {
            throw new Error(
                `GmailProvider instantiated with wrong provider type: ${profile.provider}`
            );
        }
        this.profile = profile;
        const auth = createOAuthClient();
        auth.setCredentials({
            access_token: profile.credentials?.accessToken ?? undefined,
            refresh_token: profile.credentials?.refreshToken ?? undefined,
        });
        this.auth = auth;
    }

    // ─── Public Interface ──────────────────────────────────────────────────────

    async verifyConnection(): Promise<void> {
        const gmail = google.gmail({ version: "v1", auth: this.auth });
        await gmail.users.getProfile({ userId: "me" });
    }

    async syncMessages(options?: SyncOptions): Promise<SyncResult> {
        const gmail = google.gmail({ version: "v1", auth: this.auth });
        const profileId = this.profile._id;

        // Build native Gmail API query filter parameters dynamically
        let q: string | undefined = undefined;
        if (options?.fromDate || options?.toDate) {
            const parts: string[] = [];
            if (options.fromDate) {
                const afterDate = new Date(options.fromDate)
                    .toISOString()
                    .split("T")[0];
                parts.push(`after:${afterDate}`);
            }
            if (options.toDate) {
                const beforeDate = new Date(options.toDate)
                    .toISOString()
                    .split("T")[0];
                parts.push(`before:${beforeDate}`);
            }
            q = parts.join(" ");
        }

        const listRes = await gmail.users.messages.list({
            userId: "me",
            maxResults: 50,
            q,
        });

        const messagesList = listRes.data.messages ?? [];
        let synced = 0;
        let failed = 0;
        const errors: string[] = [];

        if (messagesList.length === 0) {
            return { synced, failed };
        }

        // ── IDEMPOTENCY FILTER ──────────────────────────────────────────────────
        // Extract raw remote Gmail IDs to filter out entries already existing inside DB
        const remoteGmailIds = messagesList
            .map((m) => m.id)
            .filter((id): id is string => !!id);

        const existingMessages = await Message.find(
            {
                profileId,
                providerMessageId: { $in: remoteGmailIds },
            },
            { providerMessageId: 1 }
        ).lean();

        const existingIdsSet = new Set(
            existingMessages.map((m) => m.providerMessageId)
        );
        const idsToFetch = remoteGmailIds.filter(
            (id) => !existingIdsSet.has(id)
        );
        // ────────────────────────────────────────────────────────────────────────

        for (const id of idsToFetch) {
            try {
                const msgRes = await gmail.users.messages.get({
                    userId: "me",
                    id,
                    format: "full",
                });

                await this.processMessage(msgRes.data);
                synced++;
            } catch (err) {
                failed++;
                const msg = err instanceof Error ? err.message : String(err);
                errors.push(`Message ${id}: ${msg}`);
            }
        }

        return {
            synced,
            failed,
            errors: errors.length > 0 ? errors : undefined,
        };
    }

    async sendMail(options: SendMailOptions): Promise<{ messageId: string }> {
        const gmail = google.gmail({ version: "v1", auth: this.auth });

        const raw = buildRfc2822Message({
            from: this.profile.email,
            to: options.to,
            cc: options.cc,
            bcc: options.bcc,
            subject: options.subject,
            bodyText: options.bodyText,
            bodyHtml: options.bodyHtml,
            inReplyTo: options.inReplyTo,
            references: options.references,
        });

        const encodedMessage = Buffer.from(raw)
            .toString("base64")
            .replace(/\+/g, "-")
            .replace(/\//g, "_")
            .replace(/=+$/, "");

        const res = await gmail.users.messages.send({
            userId: "me",
            requestBody: {
                raw: encodedMessage,
                threadId: options.gmailThreadId,
            },
        });

        const messageId = res.data.id;
        if (!messageId) {
            throw new Error("Gmail send succeeded but returned no message ID");
        }

        return { messageId };
    }

    async fetchAttachment(options: FetchAttachmentOptions): Promise<Buffer> {
        const gmail = google.gmail({ version: "v1", auth: this.auth });

        if (!options.contentId) {
            throw new Error(
                `Gmail API requires attachmentId (passed via contentId fields)`
            );
        }

        const res = await gmail.users.messages.attachments.get({
            userId: "me",
            messageId: options.providerMessageId,
            id: options.contentId,
        });

        const base64Data = res.data.data;
        if (!base64Data) {
            throw new Error(
                `Attachment content payload returned completely empty from Gmail API`
            );
        }

        // Convert base64url data back into raw binary buffers
        return Buffer.from(
            base64Data.replace(/-/g, "+").replace(/_/g, "/"),
            "base64"
        );
    }

    // ─── Private Helpers ───────────────────────────────────────────────────────

    private async processMessage(msg: gmail_v1.Schema$Message): Promise<void> {
        if (!msg.id) throw new Error("Message has no id");

        const headers = msg.payload?.headers ?? [];
        const profileId = this.profile._id;

        // ── RFC headers for threading ──────────────────────────────────────────
        const rawMessageId = this.getHeader(headers, "message-id");
        const rawInReplyTo = this.getHeader(headers, "in-reply-to");
        const rawReferences = this.getHeader(headers, "references");

        const messageId = rawMessageId
            ? rawMessageId.replace(/[<>]/g, "").trim()
            : `gmail-fallback-${msg.id}`;

        const inReplyTo = rawInReplyTo
            ? rawInReplyTo.replace(/[<>]/g, "").trim()
            : undefined;

        const references = rawReferences
            ? rawReferences
                  .split(/\s+/)
                  .map((r) => r.replace(/[<>]/g, "").trim())
                  .filter(Boolean)
            : [];

        const threadKey = resolveThreadKey(messageId, inReplyTo, references);

        // ── Body & Inline Attachments Parse ────────────────────────────────────
        const extractedAttachments: GmailAttachmentPayload[] = [];

        const { bodyText, bodyHtml } = this.extractBodyAndCollectAttachments(
            msg.payload,
            extractedAttachments
        );

        // ── Address parsing ────────────────────────────────────────────────────
        const from = this.parseAddress(this.getHeader(headers, "from"));
        const to = this.parseAddressList(this.getHeader(headers, "to"));
        const cc = this.parseAddressList(this.getHeader(headers, "cc"));

        const receivedAt = new Date(parseInt(msg.internalDate ?? "0", 10));

        const tags = (msg.labelIds ?? [])
            .filter((l): l is string => typeof l === "string")
            .map((l) => l.toLowerCase());

        // ── Upsert message (Aligned to Imap DB Struct) ──────────────────────────
        const savedMessage = await Message.findOneAndUpdate(
            { profileId, messageId },
            {
                $set: {
                    providerMessageId: msg.id, // Stores bare string matching Idempotency structure
                    bodyHtml: bodyHtml || "",
                    bodyText: bodyText || "",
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
                    subject: this.getHeader(headers, "subject") ?? "",
                },
                $addToSet: {
                    tags: { $each: tags },
                },
            },
            { upsert: true, new: true }
        );

        if (!savedMessage) {
            throw new Error(
                `Failed to upsert Gmail message structure ${msg.id}`
            );
        }
        const messageObjectId = savedMessage._id as mongoose.Types.ObjectId;

        // ── Upsert thread (Aligned to Imap delta tracking calculation) ──────────
        await Thread.findOneAndUpdate(
            { threadKey, profileId },
            {
                $max: { latestMessageAt: receivedAt },
                $inc: { messageCount: 1 },
                $addToSet: { participants: from.address },
                $setOnInsert: {
                    threadKey,
                    profileId,
                    subject: this.getHeader(headers, "subject") ?? "",
                },
            },
            { upsert: true, new: false }
        );

        // ── Process Attachments (Lazy processing strategy parity) ────────────────
        if (extractedAttachments.length > 0) {
            await this.processAttachments(
                extractedAttachments,
                profileId,
                messageObjectId,
                msg.id
            );
        }
    }

    private getHeader(
        headers: gmail_v1.Schema$MessagePartHeader[],
        name: string
    ): string {
        return (
            headers.find((h) => h.name?.toLowerCase() === name.toLowerCase())
                ?.value ?? ""
        );
    }

    private extractBodyAndCollectAttachments(
        payload: gmail_v1.Schema$MessagePart | undefined,
        attachments: GmailAttachmentPayload[]
    ): { bodyText: string; bodyHtml: string } {
        if (!payload) return { bodyText: "", bodyHtml: "" };

        let bodyText = "";
        let bodyHtml = "";

        // Collect attachment fields if a specific node represents a document file payload boundary
        if (payload.filename && payload.body?.attachmentId) {
            attachments.push({
                filename: payload.filename,
                mimeType: payload.mimeType ?? "application/octet-stream",
                size: payload.body.size ?? 0,
                attachmentId: payload.body.attachmentId,
                contentDisposition:
                    this.getHeader(
                        payload.headers ?? [],
                        "content-disposition"
                    ) || "attachment",
            });
        }

        if (payload.mimeType === "text/plain" && !payload.filename) {
            bodyText = this.decodeBody(payload.body?.data);
        } else if (payload.mimeType === "text/html" && !payload.filename) {
            bodyHtml = this.decodeBody(payload.body?.data);
        } else {
            for (const part of payload.parts ?? []) {
                const nested = this.extractBodyAndCollectAttachments(
                    part,
                    attachments
                );
                if (!bodyText && nested.bodyText) bodyText = nested.bodyText;
                if (!bodyHtml && nested.bodyHtml) bodyHtml = nested.bodyHtml;
            }
        }

        return { bodyText, bodyHtml };
    }

    private async processAttachments(
        attachments: GmailAttachmentPayload[],
        profileId: mongoose.Types.ObjectId,
        messageId: mongoose.Types.ObjectId,
        providerMessageId: string
    ): Promise<void> {
        const gmail = google.gmail({ version: "v1", auth: this.auth });

        for (const att of attachments) {
            const filename = att.filename ?? "unnamed";
            const mimeType = att.mimeType;
            const size = att.size;
            const isInline = att.contentDisposition
                .toLowerCase()
                .includes("inline");
            const disposition: "attachment" | "inline" = isInline
                ? "inline"
                : "attachment";
            const shouldStoreNow = size < ONE_MB;

            // Note: We use att.attachmentId as contentId tracking references so it's readily accessible to fetchAttachment() later
            if (shouldStoreNow) {
                try {
                    const res = await gmail.users.messages.attachments.get({
                        userId: "me",
                        messageId: providerMessageId,
                        id: att.attachmentId,
                    });

                    const buffer = res.data.data
                        ? Buffer.from(
                              res.data.data
                                  .replace(/-/g, "+")
                                  .replace(/_/g, "/"),
                              "base64"
                          )
                        : Buffer.alloc(0);

                    await AttachmentService.storeInline({
                        buffer,
                        profileId,
                        messageId,
                        filename,
                        mimeType,
                        size,
                        disposition,
                        contentId: att.attachmentId,
                    });
                } catch (err) {
                    console.error(
                        `[GmailProvider] Failed to process inline attachment "${filename}": ${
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
                            contentId: att.attachmentId,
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
                        `[GmailProvider] Failed to queue pending attachment "${filename}": ${
                            err instanceof Error ? err.message : String(err)
                        }`
                    );
                }
            }
        }
    }

    private decodeBody(data?: string | null): string {
        if (!data) return "";
        return Buffer.from(
            data.replace(/-/g, "+").replace(/_/g, "/"),
            "base64"
        ).toString("utf-8");
    }

    private parseAddress(raw: string): { name?: string; address: string } {
        if (!raw) return { address: "unknown" };
        const match = raw.match(/^(.+?)\s*<(.+?)>$/);
        if (match) {
            return {
                name: match[1].trim() || undefined,
                address: match[2].trim(),
            };
        }
        return { address: raw.trim() };
    }

    private parseAddressList(
        raw: string
    ): { name?: string; address: string }[] {
        if (!raw) return [];
        return raw.split(",").map((s) => this.parseAddress(s.trim()));
    }
}
