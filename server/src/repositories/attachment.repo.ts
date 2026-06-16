// src/repositories/attachment.repo.ts

import mongoose from "mongoose";
import {
    Attachment,
    AttachmentStatus,
    IAttachment,
} from "../models/attachment.model";

export const attachmentRepository = {
    create: (data: Partial<IAttachment>): Promise<IAttachment> =>
        Attachment.create(data),

    findByMessageId: (
        messageId: mongoose.Types.ObjectId
    ): Promise<IAttachment[]> => Attachment.find({ messageId }),

    findById: (id: mongoose.Types.ObjectId): Promise<IAttachment | null> =>
        Attachment.findById(id),

    findPendingFetch: (): Promise<IAttachment[]> =>
        Attachment.find({ status: "pending_fetch" }),

    // Used by attachmentJob to claim a record atomically before fetching.
    // Returns null if another worker already claimed it.
    claimForFetch: (
        attachmentId: mongoose.Types.ObjectId
    ): Promise<IAttachment | null> =>
        Attachment.findOneAndUpdate(
            { _id: attachmentId, status: "pending_fetch" },
            { $set: { status: "fetching" } },
            { new: true }
        ),

    // Called after successful disk write
    markAvailable: (
        attachmentId: mongoose.Types.ObjectId,
        storagePath: string,
        sha256: string
    ): Promise<IAttachment | null> =>
        Attachment.findByIdAndUpdate(
            attachmentId,
            { $set: { status: "available", storagePath, sha256 } },
            { new: true }
        ),

    // Called when attachmentJob exhausts retries
    markFailed: (
        attachmentId: mongoose.Types.ObjectId,
        error: string
    ): Promise<IAttachment | null> =>
        Attachment.findByIdAndUpdate(
            attachmentId,
            { $set: { status: "failed", error } },
            { new: true }
        ),

    // Dedup check — if another attachment already has this hash and is on disk,
    // we reuse its storagePath instead of writing again.
    findByHash: (sha256: string): Promise<IAttachment | null> =>
        Attachment.findOne({
            sha256,
            status: { $in: ["available", "stored_inline"] },
        }),

    // Reset stuck 'fetching' records back to 'pending_fetch' on worker restart.
    // [Inference] A worker crash mid-fetch leaves records stuck in 'fetching'.
    resetStuckFetching: (): Promise<mongoose.UpdateWriteOpResult> =>
        Attachment.updateMany(
            { status: "fetching" },
            { $set: { status: "pending_fetch" } }
        ),
};
