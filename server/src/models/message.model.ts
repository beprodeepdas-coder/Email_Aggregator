// src/models/message.model.ts
import mongoose, { Schema, Document } from "mongoose";

export interface IMessage extends Document {
  profileId: mongoose.Types.ObjectId;
  providerMessageId: string;
  messageId: string;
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
  jobId?: string; // send job deduplication — set on sent messages only
}

const MessageSchema = new Schema<IMessage>(
  {
    profileId: {
      type: Schema.Types.ObjectId,
      ref: "Profile",
      required: true,
    },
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
    jobId: { type: String, index: true, sparse: true }, // sparse: only indexes docs where jobId exists
  },
  { timestamps: true }
);

MessageSchema.index(
  {
    subject: "text",
    bodyText: "text",
    "from.address": "text",
  },
  {
    weights: {
      subject: 10,
      "from.address": 5,
      bodyText: 1,
    },
    name: "message_text_search",
  }
);

MessageSchema.index({ profileId: 1, receivedAt: -1 });
MessageSchema.index({ profileId: 1, threadKey: 1 });
MessageSchema.index({ providerMessageId: 1, profileId: 1 }, { unique: true });

const Message = mongoose.model<IMessage>("Message", MessageSchema);

export default Message;