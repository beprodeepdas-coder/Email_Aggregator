// src/models/attachment.model.ts

import mongoose, { Document, Schema } from 'mongoose';

export type AttachmentStatus =
  | 'stored_inline'   // small / inline — already on disk, written during sync
  | 'pending_fetch'   // >= 1 MB — metadata only, waiting for attachmentJob
  | 'fetching'        // attachmentJob picked it up
  | 'available'       // attachmentJob wrote it to disk successfully
  | 'failed';         // attachmentJob exhausted retries

export interface IAttachment extends Document {
  messageId:   mongoose.Types.ObjectId;
  profileId:   mongoose.Types.ObjectId;
  filename:    string;
  mimeType:    string;
  size:        number;                  // bytes
  disposition: 'attachment' | 'inline';
  contentId?:  string;                  // cid: value for inline attachments
  status:      AttachmentStatus;
  storagePath?: string;                 // relative path under server/uploads/
  sha256?:     string;                  // content hash — set after write, used for dedup
  error?:      string;                  // last error from attachmentJob, if failed
}

const AttachmentSchema = new Schema<IAttachment>(
  {
    messageId:   { type: Schema.Types.ObjectId, ref: 'Message', required: true, index: true },
    profileId:   { type: Schema.Types.ObjectId, ref: 'Profile', required: true },
    filename:    { type: String, required: true },
    mimeType:    { type: String, required: true },
    size:        { type: Number, required: true },
    disposition: { type: String, enum: ['attachment', 'inline'], required: true },
    contentId:   { type: String },
    status:      {
      type: String,
      enum: ['stored_inline', 'pending_fetch', 'fetching', 'available', 'failed'],
      required: true,
      default: 'pending_fetch',
    },
    storagePath: { type: String },
    sha256:      { type: String, index: true, sparse: true },
    error:       { type: String },
  },
  { timestamps: true }
);

// Primary lookup: all attachments for a message
AttachmentSchema.index({ messageId: 1, status: 1 });

export const Attachment = mongoose.model<IAttachment>('Attachment', AttachmentSchema);