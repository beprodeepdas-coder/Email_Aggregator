// src/models/Message.ts
import mongoose, { Schema, Document } from 'mongoose';

export interface IMessage extends Document {
  profileId: mongoose.Types.ObjectId;
  providerMessageId: string;
  messageId: string;       // RFC 2822 Message-ID header
  inReplyTo?: string;
  references: string[];
  threadKey: string;
  from: { name?: string; address: string };
  to: { name?: string; address: string }[];
  cc?: { name?: string; address: string }[];
  bcc?: { name?: string; address: string }[];
  subject?: string;
  bodyText?: string;
  bodyHtml?: string;
  receivedAt: Date;
  tags: string[];
}

const MessageSchema = new Schema<IMessage>(
  {
    profileId: { type: Schema.Types.ObjectId, ref: 'Profile', required: true },
    providerMessageId: { type: String, required: true },
    messageId: { type: String, required: true },
    inReplyTo: String,
    references: [String],
    threadKey: { type: String, required: true, index: true },
    from: { name: String, address: { type: String, required: true } },
    to: [{ name: String, address: String }],
    cc: [{ name: String, address: String }],
    bcc: [{ name: String, address: String }],
    subject: String,
    bodyText: String,
    bodyHtml: String,
    receivedAt: { type: Date, required: true },
    tags: [String],
  },
  { timestamps: true }
);

MessageSchema.index({ providerMessageId: 1, profileId: 1 }, { unique: true });

const Message = mongoose.model<IMessage>('Message', MessageSchema);

export default Message;