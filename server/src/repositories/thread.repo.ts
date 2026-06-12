import { Types } from 'mongoose';
import Thread, { IThread } from '../models/thread.model';

export const threadRepository = {

  findByProfile: (profileId: string | Types.ObjectId, limit = 50, skip = 0) =>
    Thread.find({ profileId })
      .sort({ latestMessageAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),

  findByThreadKey: (threadKey: string, profileId: string | Types.ObjectId) =>
    Thread.findOne({ threadKey, profileId }).lean(),

  // Creates thread if not exists, updates metadata if it does
  upsert: (
    threadKey: string,
    profileId: string | Types.ObjectId,
    data: {
      subject?: string;
      participantAddress: string;
      receivedAt: Date;
    }
  ) =>
    Thread.findOneAndUpdate(
      { threadKey, profileId },
      {
        $max: { latestMessageAt: data.receivedAt },
        $inc: { messageCount: 1 },
        $addToSet: { participants: data.participantAddress },
        $setOnInsert: {
          threadKey,
          profileId,
          subject: data.subject ?? '',
        },
      },
      { upsert: true, new: false }
    ),

};