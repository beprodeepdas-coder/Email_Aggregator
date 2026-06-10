import { Request, Response } from 'express';
import { profileRepo } from '../repositories/profile.repo';

export const profileController = {
  listProfiles: async (_req: Request, res: Response): Promise<void> => {
    try {
      const profiles = await profileRepo.findAllActive();
      res.json(profiles);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },
};