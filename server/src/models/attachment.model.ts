import mongoose, { Document, Schema } from 'mongoose';

export interface IAttachment extends Document {
  messageId:    mongoose.Types.ObjectId;
  profileId:    mongoose.Types.ObjectId;
  filename:     string;
  mimeType:     string;
  size:         number;
  gmailAttachmentId?: string;   // for received emails
  inlineData?:  string;         // base64 — for small attachments < 1MB
  disposition:  'attachment' | 'inline';
}

const AttachmentSchema = new Schema<IAttachment>(
  {
    messageId:        { type: Schema.Types.ObjectId, ref: 'Message', required: true },
    profileId:        { type: Schema.Types.ObjectId, ref: 'Profile', required: true },
    filename:         { type: String, required: true },
    mimeType:         { type: String, required: true },
    size:             { type: Number, required: true },
    gmailAttachmentId:{ type: String },
    inlineData:       { type: String },      // stored only if < 1MB
    disposition:      { type: String, enum: ['attachment', 'inline'], default: 'attachment' },
  },
  { timestamps: true }
);

export const Attachment = mongoose.model<IAttachment>('Attachment', AttachmentSchema);