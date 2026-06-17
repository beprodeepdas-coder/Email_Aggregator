// src/models/activity.model.ts

import mongoose, { Document, Schema } from 'mongoose';

export type ActivityType   = 'sync' | 'send';
export type ActivityStatus = 'queued' | 'in_progress' | 'completed' | 'failed';

export interface IActivityEvent {
  ts:         Date;
  state:      string;  
  profileId?: string;
  messageId?: string;
  error?:     string;
}

export interface IActivity extends Document {
  userId:     mongoose.Types.ObjectId;
  profileId:  mongoose.Types.ObjectId;
  type:       ActivityType;
  status:     ActivityStatus;
  startedAt:  Date;
  endedAt?:   Date;
  jobId:      string;   // links back to the RabbitMQ job
  summary: {
    total:     number;
    succeeded: number;
    failed:    number;
  };
  events: IActivityEvent[];
}

const ActivityEventSchema = new Schema<IActivityEvent>(
  {
    ts:        { type: Date,   required: true },
    state:     { type: String, required: true },
    profileId: { type: String },
    messageId: { type: String },
    error:     { type: String },
  },
  { _id: false }
);

const ActivitySchema = new Schema<IActivity>(
  {
    userId:    { type: Schema.Types.ObjectId, ref: 'User',    required: true, index: true },
    profileId: { type: Schema.Types.ObjectId, ref: 'Profile', required: true },
    type:      { type: String, enum: ['sync', 'send'],                        required: true },
    status:    { type: String, enum: ['queued', 'in_progress', 'completed', 'failed'], required: true },
    startedAt: { type: Date,   required: true },
    endedAt:   { type: Date },
    jobId:     { type: String, required: true, index: true },
    summary: {
      total:     { type: Number, default: 0 },
      succeeded: { type: Number, default: 0 },
      failed:    { type: Number, default: 0 },
    },
    events: [ActivityEventSchema],
  },
  { timestamps: true }
);

// Most recent first for the activity page
ActivitySchema.index({ userId: 1, startedAt: -1 });

export const Activity = mongoose.model<IActivity>('Activity', ActivitySchema);