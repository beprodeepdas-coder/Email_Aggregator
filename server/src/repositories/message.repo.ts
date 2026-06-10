import { IMessage, Message } from "../models/message.model";

export const messageRepo = {
    upsert: (
        profileId: string,
        providerMessageId: string,
        data: Partial<IMessage>
    ) =>
        Message.findOneAndUpdate(
            { profileId, providerMessageId },
            { ...data, profileId, providerMessageId },
            { upsert: true, new: true }
        ),

    findByProfile: (profileId: string, limit = 50, skip = 0) =>
        Message.find({ profileId }).sort({ date: -1 }).skip(skip).limit(limit),

    findByTag: (profileId: string, tag: string) =>
        Message.find({ profileId, tags: tag }).sort({ date: -1 }),

    search: (profileId: string, query: string) =>
        Message.find(
            { profileId, $text: { $search: query } },
            { score: { $meta: "textScore" } }
        ).sort({ score: { $meta: "textScore" } }),
    findById: (id: string) => Message.findById(id),
};
