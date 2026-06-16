import { Request, Response } from "express";
import { SyncService } from "../services/SyncService";
import { messageRepository } from "../repositories/message.repo";
import { profileRepository } from "../repositories/profile.repo";
import { publisher } from "../queue/publisher";
import { v4 as uuidv4 } from "uuid";

export const syncController = {
    // POST /api/sync/:profileId
    syncOne: async (req: Request, res: Response): Promise<void> => {
        const userId = req.user!.id;
        const { profileId } = req.params;

        const result = await SyncService.syncOne(profileId, userId);
        res.status(200).json(result);
    },

    // POST /api/sync
    syncAll: async (req: Request, res: Response): Promise<void> => {
        const userId = req.user!.id;

        const results = await SyncService.syncAll(userId);
        res.status(200).json({ results });
    },

    // GET /api/sync/:profileId/messages
    listMessages: async (req: Request, res: Response): Promise<void> => {
        const userId = req.user!.id;
        const { profileId } = req.params;
        const { limit = "50", skip = "0" } = req.query;

        // Ownership check — profileId must belong to this user
        const profile = await profileRepository.findByIdAndUser(
            profileId,
            userId
        );

        if (!profile) {
            res.status(404).json({ message: "Profile not found" });
            return;
        }

        const messages = await messageRepository.findByProfile(
            profileId,
            Number(limit),
            Number(skip)
        );

        res.status(200).json({ messages });
    },

    // Add this export alongside your existing syncController object
    enqueueSyncJob: async (req: Request, res: Response): Promise<void> => {
        const userId = req.user!.id;
        const { profileId } = req.params;
        // Accept optional custom dates from the frontend payload
        const { fromDate, toDate } = req.body;

        const profile = await profileRepository.findByIdAndUser(
            profileId,
            userId
        );
        if (!profile) {
            res.status(404).json({ message: "Profile not found" });
            return;
        }
        if (profile.status !== "active") {
            res.status(400).json({ message: "Profile is not active" });
            return;
        }

        const jobId = uuidv4();
        await publisher.enqueueSyncJob({
            jobId,
            profileId,
            userId: userId.toString(),
            maxAttempts: 3,
            // Forward custom windows over to the RabbitMQ publisher schema
            fromDate,
            toDate,
        });

        res.status(202).json({ message: "Sync job queued", jobId });
    },
};
