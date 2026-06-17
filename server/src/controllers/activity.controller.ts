// src/controllers/activity.controller.ts

import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { activityRepository } from '../repositories/activity.repo';

export const activityController = {

  // GET /activities
  // Returns the 50 most recent activities for the authenticated user.
  list: async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        res.status(401).json({ message: 'Unauthorized' });
        return;
      }

      const userId = new mongoose.Types.ObjectId(req.user.id);
      const activities = await activityRepository.findByUserId(userId);

      res.json({ activities });
    } catch (err) {
      next(err);
    }
  },
};