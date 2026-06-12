// src/models/Thread.ts
import mongoose, { Schema, Document } from 'mongoose';

export interface IThread extends Document {
  threadKey: string;
  profileId: mongoose.Types.ObjectId; // threads are per-profile for now
  subject?: string;
  participants: string[];
  latestMessageAt: Date;
  messageCount: number;
}

const ThreadSchema = new Schema<IThread>(
  {
    threadKey: { type: String, required: true },
    profileId: { type: Schema.Types.ObjectId, ref: 'Profile', required: true },
    subject: String,
    participants: [String],
    latestMessageAt: Date,
    messageCount: { type: Number, default: 1 },
  },
  { timestamps: true }
);

ThreadSchema.index({ threadKey: 1, profileId: 1 }, { unique: true });
ThreadSchema.index({ profileId: 1, latestMessageAt: -1 }); // for inbox sorting

const Thread = mongoose.model<IThread>('Thread', ThreadSchema);
export default Thread;