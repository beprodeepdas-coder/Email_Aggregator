import mongoose, { Document, Schema } from 'mongoose';

export interface IMessage extends Document {
  profileId: mongoose.Types.ObjectId;
  providerMessageId: string;
  threadId: string;
  subject: string;
  from: string;
  to: string[];
  date: Date;
  snippet: string;
  bodyPlain: string;
  bodyHtml: string;
  tags: string[];
  isRead: boolean;
}

const MessageSchema = new Schema<IMessage>(
  {
    profileId:         { type: Schema.Types.ObjectId, ref: 'Profile', required: true },
    providerMessageId: { type: String, required: true },
    threadId:          { type: String, required: true },
    subject:           { type: String, default: '' },
    from:              { type: String, default: '' },
    to:                { type: [String], default: [] },
    date:              { type: Date, required: true },
    snippet:           { type: String, default: '' },
    bodyPlain:         { type: String, default: '' },
    bodyHtml:          { type: String, default: '' },
    tags:              { type: [String], default: [] },
    isRead:            { type: Boolean, default: false },
  },
  { timestamps: true }
);

// Idempotent re-sync — same message never stored twice
MessageSchema.index({ profileId: 1, providerMessageId: 1 }, { unique: true });

// Full-text search over subject, body, sender
MessageSchema.index({ subject: 'text', bodyPlain: 'text', from: 'text' });

export const Message = mongoose.model<IMessage>('Message', MessageSchema);