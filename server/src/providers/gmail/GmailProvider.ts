import { google, gmail_v1 } from "googleapis";
import {
    FetchAttachmentOptions,
    MailProvider,
    SendMailOptions,
    SyncOptions,
    SyncResult,
} from "../interfaces/MailProvider";
import { resolveThreadKey } from "../../services/ThreadResolver";
import { IProfile } from "../../models/profile.model";
import { messageRepository } from "../../repositories/message.repo";
import { threadRepository } from "../../repositories/thread.repo";
import { createOAuthClient } from "../../config/google.config";
import { buildRfc2822Message } from "../../utils/mimeBuilder";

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

        this.auth.setCredentials({
            access_token: profile.credentials?.accessToken ?? undefined,
            refresh_token: profile.credentials?.refreshToken ?? undefined,
        });
    }

    // ─── Public Interface ──────────────────────────────────────────────────────

    async verifyConnection(): Promise<void> {
        const gmail = google.gmail({ version: "v1", auth: this.auth });
        // getProfile is a lightweight call — just checks auth is valid
        await gmail.users.getProfile({ userId: "me" });
    }

    async syncMessages(options?: SyncOptions): Promise<SyncResult> {
        const gmail = google.gmail({ version: "v1", auth: this.auth });

        const listRes = await gmail.users.messages.list({
            userId: "me",
            maxResults: 50,
        });

        const messageIds = listRes.data.messages ?? [];
        let synced = 0;
        let failed = 0;
        const errors: string[] = [];

        for (const { id } of messageIds) {
            if (!id) continue;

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

    // Phase 3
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

        // Gmail API expects base64url-encoded RFC 2822 message
        const encodedMessage = Buffer.from(raw)
            .toString("base64")
            .replace(/\+/g, "-")
            .replace(/\//g, "_")
            .replace(/=+$/, "");

        const res = await gmail.users.messages.send({
            userId: "me",
            requestBody: {
                raw: encodedMessage,
                // If replying, attach to the existing Gmail thread
                threadId: options.gmailThreadId,
            },
        });

        const messageId = res.data.id;
        if (!messageId)
            throw new Error("Gmail send succeeded but returned no message ID");

        return { messageId };
    }

    async fetchAttachment(_options: FetchAttachmentOptions): Promise<Buffer> {
        throw new Error("GmailProvider.fetchAttachment() not yet implemented");
    }

    // ─── Private Helpers ───────────────────────────────────────────────────────

    private async processMessage(msg: gmail_v1.Schema$Message): Promise<void> {
        if (!msg.id) throw new Error("Message has no id");

        const headers = msg.payload?.headers ?? [];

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

        // ── Body extraction ────────────────────────────────────────────────────
        const { bodyText, bodyHtml } = this.extractBody(msg.payload);

        // ── Address parsing ────────────────────────────────────────────────────
        const from = this.parseAddress(this.getHeader(headers, "from"));
        const to = this.parseAddressList(this.getHeader(headers, "to"));
        const cc = this.parseAddressList(this.getHeader(headers, "cc"));

        const receivedAt = new Date(parseInt(msg.internalDate ?? "0", 10));

        const tags = (msg.labelIds ?? [])
            .filter((l): l is string => typeof l === "string")
            .map((l) => l.toLowerCase());

        const profileStringId = this.profile._id.toString();

        // ── Upsert message ─────────────────────────────────────────────────────
        await messageRepository.upsert(profileStringId, msg.id, {
            messageId,
            inReplyTo,
            references,
            threadKey,
            from,
            to,
            cc,
            subject: this.getHeader(headers, "subject"),
            bodyText,
            bodyHtml,
            receivedAt,
            tags,
        });

        // ── Upsert thread ──────────────────────────────────────────────────────
        await threadRepository.upsert(threadKey, profileStringId, {
            subject: this.getHeader(headers, "subject"),
            participantAddress: from.address,
            receivedAt,
        });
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

    private extractBody(payload?: gmail_v1.Schema$MessagePart): {
        bodyText: string;
        bodyHtml: string;
    } {
        if (!payload) return { bodyText: "", bodyHtml: "" };

        let bodyText = "";
        let bodyHtml = "";

        if (payload.mimeType === "text/plain") {
            bodyText = this.decodeBody(payload.body?.data);
        } else if (payload.mimeType === "text/html") {
            bodyHtml = this.decodeBody(payload.body?.data);
        } else {
            // Recurse into parts — handles multipart/alternative, multipart/mixed
            for (const part of payload.parts ?? []) {
                const nested = this.extractBody(part);
                if (!bodyText && nested.bodyText) bodyText = nested.bodyText;
                if (!bodyHtml && nested.bodyHtml) bodyHtml = nested.bodyHtml;
            }
        }

        return { bodyText, bodyHtml };
    }

    private decodeBody(data?: string | null): string {
        if (!data) return "";
        return Buffer.from(
            data.replace(/-/g, "+").replace(/_/g, "/"),
            "base64"
        ).toString("utf-8");
    }

    // Parses "Display Name <email@domain.com>" or bare "email@domain.com"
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
