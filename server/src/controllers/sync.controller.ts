import { Request, Response } from 'express';
import { SyncService } from '../services/SyncService';
import { messageRepository } from '../repositories/message.repo';
import { profileRepository } from '../repositories/profile.repo';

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
    const { limit = '50', skip = '0' } = req.query;

    // Ownership check — profileId must belong to this user
    const profile = await profileRepository.findByIdAndUser(profileId, userId);

    if (!profile) {
      res.status(404).json({ message: 'Profile not found' });
      return;
    }

    const messages = await messageRepository.findByProfile(
      profileId,
      Number(limit),
      Number(skip)
    );

    res.status(200).json({ messages });
  },

};