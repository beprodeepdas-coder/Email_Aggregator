// search.controller.ts
import { Request, Response, NextFunction } from 'express';
import Message from '../models/message.model';
import { profileRepository } from '../repositories/profile.repo';
import mongoose from 'mongoose';

export const searchMessages = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const userId = req.user!.id;
    const { q, profileId } = req.query;

    if (!q || typeof q !== 'string' || q.trim().length === 0) {
      res.status(400).json({ message: 'Query parameter q is required' });
      return;
    }

    const profile = await profileRepository.findByIdAndUser(profileId as string, userId);
    if (!profile) {
      res.status(404).json({ message: 'Profile not found' });
      return;
    }

    const sanitized = q.trim();

    // Using Aggregate for Atlas Search
    const messages = await Message.aggregate([
      {
        $search: {
          index: "message_text_search", // Must match your Atlas Search Index name
          compound: {
            must: [
              {
                text: {
                  query: sanitized,
                  path: ["subject", "bodyText", "from.address"],
                  fuzzy: {
                    maxEdits: 1,      // Allows 1 typo (e.g., 'gmeil' -> 'gmail')
                    prefixLength: 1   // Requires the first letter to be correct (improves performance)
                  }
                }
              }
            ],
            filter: [
              {
                // Ensures users only search within their own profile
                equals: {
                  value: new mongoose.Types.ObjectId(profileId as string),
                  path: "profileId"
                }
              }
            ]
          }
        }
      },
      { $limit: 100 }
    ]);

    res.status(200).json({ query: sanitized, count: messages.length, messages });
  } catch (err) {
    next(err);
  }
};