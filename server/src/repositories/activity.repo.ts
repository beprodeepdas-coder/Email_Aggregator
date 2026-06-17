// src/repositories/activity.repo.ts

import mongoose from 'mongoose';
import { Activity, IActivity, ActivityStatus } from '../models/activity.model';

export const activityRepository = {

  create: (data: Partial<IActivity>): Promise<IActivity> =>
    Activity.create(data),

  findByJobId: (jobId: string): Promise<IActivity | null> =>
    Activity.findOne({ jobId }),

  findByUserId: (
    userId: mongoose.Types.ObjectId,
    limit = 50
  ): Promise<IActivity[]> =>
    Activity.find({ userId })
      .sort({ startedAt: -1 })
      .limit(limit)
      .lean(),

  updateStatus: (
    jobId: string,
    status: ActivityStatus,
    extra?: Partial<Pick<IActivity, 'endedAt' | 'summary'>>
  ): Promise<IActivity | null> =>
    Activity.findOneAndUpdate(
      { jobId },
      { $set: { status, ...extra } },
      { new: true }
    ),

  pushEvent: (
    jobId: string,
    event: IActivity['events'][number]
  ): Promise<IActivity | null> =>
    Activity.findOneAndUpdate(
      { jobId },
      { $push: { events: event } },
      { new: true }
    ),

  incrementSummary: (
    jobId: string,
    field: 'succeeded' | 'failed'
  ): Promise<IActivity | null> =>
    Activity.findOneAndUpdate(
      { jobId },
      {
        $inc: {
          'summary.total': 1,
          [`summary.${field}`]: 1,
        },
      },
      { new: true }
    ),
};