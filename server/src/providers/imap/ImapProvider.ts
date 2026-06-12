import { ImapFlow, ImapFlowOptions, FetchMessageObject } from "imapflow";
import { simpleParser, ParsedMail, AddressObject } from "mailparser";
import { Readable } from "stream";
import { IProfile } from "../../models/profile.model";
import Thread from "../../models/thread.model";
import Message from "../../models/message.model";
import {
    MailProvider,
    SendMailOptions,
    SyncResult,
} from "../interfaces/MailProvider";
import { resolveThreadKey } from "../../services/ThreadResolver";
import { decryptAppPassword } from "../../utils/encryption";

const DEFAULT_SYNC_DAYS = 30;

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
            await client.logout().catch(() => {
                // logout failure after a successful connect is non-critical
            });
        }
    }

    async syncMessages(): Promise<SyncResult> {
        const client = this.buildClient();
        let synced = 0;
        let failed = 0;
        const errors: string[] = [];

        try {
            await client.connect();
            await client.mailboxOpen("INBOX");

            const since = this.getSinceDate();
            const uids = await client.search({ since }, { uid: true });

            if (!uids || uids.length === 0) {
                return { synced: 0, failed: 0 };
            }

            const BATCH_SIZE = 25;
            for (let i = 0; i < uids.length; i += BATCH_SIZE) {
                const batch = uids.slice(i, i + BATCH_SIZE);
                const results = await this.fetchBatch(client, batch);

                for (const result of results) {
                    try {
                        await this.processMessage(result);
                        synced++;
                    } catch (err) {
                        failed++;
                        const msg =
                            err instanceof Error ? err.message : String(err);
                        errors.push(`UID ${result.uid}: ${msg}`);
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

    async sendMail(_options: SendMailOptions): Promise<{ messageId: string }> {
        throw new Error(
            "ImapProvider.sendMail() not implemented — use SmtpProvider in Phase 3"
        );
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
            auth: {
                user: this.profile.email,
                pass: decrypted,
                },
            tls: {
                // 💡 FIXED: Enforce strict checking only in production.
                // In development, this sets rejectUnauthorized to false to allow self-signed certificates.
                rejectUnauthorized: process.env.NODE_ENV === "production",
            },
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

    private async processMessage(raw: FetchMessageObject): Promise<void> {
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

        // Upsert message
        await Message.findOneAndUpdate(
            {
                profileId,
                providerMessageId: String(raw.uid),
            },
            {
                $setOnInsert: {
                    profileId,
                    providerMessageId: String(raw.uid),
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
                    tags: [],
                },
            },
            { upsert: true, new: false }
        );

        // Upsert thread
        await Thread.findOneAndUpdate(
            {
                threadKey,
                profileId,
            },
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
            .map((r: string) => r.replace(/[<>]/g, "").trim())
            .filter((r: string) => r.length > 0);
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