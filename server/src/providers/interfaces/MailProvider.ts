// src/providers/interfaces/MailProvider.ts

export interface SyncResult {
  synced: number;
  failed: number;
  errors?: string[];
}

export interface SendMailOptions {
  to: string[];
  cc?: string[];
  bcc?: string[];
  subject: string;
  bodyText?: string;
  bodyHtml?: string;
  inReplyTo?: string;
  references?: string[];
}

export interface MailProvider {
  syncMessages(): Promise<SyncResult>;
  sendMail(options: SendMailOptions): Promise<{ messageId: string }>;
  verifyConnection(): Promise<void>; // throws on failure
}