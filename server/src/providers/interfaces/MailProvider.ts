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
  // Reply threading headers
  inReplyTo?: string;
  references?: string[];
  // Gmail-specific: attach sent message to existing Gmail thread
  // Ignored by ImapProvider
  gmailThreadId?: string;
}

export interface MailProvider {
  syncMessages(): Promise<SyncResult>;
  sendMail(options: SendMailOptions): Promise<{ messageId: string }>;
  verifyConnection(): Promise<void>; // throws on failure
}