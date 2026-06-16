// src/providers/interfaces/MailProvider.ts

export interface SyncResult {
    synced: number;
    failed: number;
    errors?: string[];
}

export interface SyncOptions {
    fromDate?: string | Date;
    toDate?: string | Date;
}

export interface SendMailOptions {
    to: string[];
    cc?: string[];
    bcc?: string[];
    subject: string;
    bodyText?: string;
    bodyHtml?: string;
    // Reply threading headers
    inReplyTo?: string;
    references?: string[];
    // Gmail-specific: attach sent message to existing Gmail thread
    // Ignored by ImapProvider
    gmailThreadId?: string;
    // attachments fields
    attachments?: {
        filename: string;
        mimeType: string;
        content: Buffer;
    }[];
}

export interface FetchAttachmentOptions {
    providerMessageId: string;
    filename: string;
    contentId?: string;
}

export interface MailProvider {
    syncMessages(options?: SyncOptions): Promise<SyncResult>;
    sendMail(options: SendMailOptions): Promise<{ messageId: string }>;
    verifyConnection(): Promise<void>;
    fetchAttachment(options: FetchAttachmentOptions): Promise<Buffer>;
}
