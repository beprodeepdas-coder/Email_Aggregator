import { Attachment, IAttachment } from '../models/attachment.model';
import mongoose from 'mongoose';

export const attachmentRepo = {
  create: (data: Partial<IAttachment>) =>
    Attachment.create(data),

  findByMessageId: (messageId: string) =>
    Attachment.find({ messageId: new mongoose.Types.ObjectId(messageId) }),

  findByProfileId: (profileId: string) =>
    Attachment.find({ profileId: new mongoose.Types.ObjectId(profileId) }),
};