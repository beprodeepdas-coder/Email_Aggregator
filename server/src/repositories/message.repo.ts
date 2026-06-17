import { Types } from "mongoose";
import Message, { IMessage } from "../models/message.model";

export const messageRepository = {
    findByProfile: (profileId: string | Types.ObjectId, limit = 50, skip = 0) =>
        Message.find({ profileId })
            .sort({ receivedAt: -1 })
            .skip(skip)
            .limit(limit)
            .lean(),

    findByThreadKey: (threadKey: string, profileId: string | Types.ObjectId) =>
        Message.find({ threadKey, profileId }).sort({ receivedAt: 1 }).lean(),

    findById: (id: string) => Message.findById(id).lean(),

    findByProviderMessageId: (
        providerMessageId: string,
        profileId: string | Types.ObjectId
    ) => Message.findOne({ providerMessageId, profileId }).lean(),

    findByJobId: (jobId: string) => Message.findOne({ jobId }).lean(),

    // Idempotent — $setOnInsert means existing messages are never overwritten
    upsert: (
        profileId: string | Types.ObjectId,
        providerMessageId: string,
        data: Omit<Partial<IMessage>, "profileId" | "providerMessageId">
    ) =>
        Message.findOneAndUpdate(
            { profileId, providerMessageId },
            { $setOnInsert: { profileId, providerMessageId, ...data } },
            { upsert: true, new: false }
        ),

    upsertByMessageId: (
        profileId: string | Types.ObjectId,
        messageId: string,
        data: Omit<Partial<IMessage>, "profileId" | "messageId">
    ) =>
        Message.findOneAndUpdate(
            { profileId, messageId }, // 💡 Match strictly on the unique SMTP header key
            {
                $setOnInsert: {
                    profileId,
                    messageId,
                    ...data,
                },
            },
            { upsert: true, new: false }
        ),

    countByProfile: (profileId: string | Types.ObjectId) =>
        Message.countDocuments({ profileId }),
};
