import { Request, Response, NextFunction } from 'express';
import Message from '../models/message.model';
import { profileRepository } from '../repositories/profile.repo';

export const searchMessages = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = req.user!.id;
    const { q, profileId } = req.query;

    if (!q || typeof q !== 'string' || q.trim().length === 0) {
      res.status(400).json({ message: 'Query parameter q is required' });
      return;
    }

    if (!profileId || typeof profileId !== 'string') {
      res.status(400).json({ message: 'Query parameter profileId is required' });
      return;
    }

    const profile = await profileRepository.findByIdAndUser(profileId, userId);
    if (!profile) {
      res.status(404).json({ message: 'Profile not found' });
      return;
    }

    const sanitized = q.trim();

    const messages = await Message.find(
      {
        profileId,
        $text: { $search: sanitized },
      },
      {
        score: { $meta: 'textScore' },
      }
    )
      .sort({ score: { $meta: 'textScore' }, receivedAt: -1 })
      .limit(100)
      .lean();

    res.status(200).json({
      query: sanitized,
      count: messages.length,
      messages,
    });
  } catch (err) {
    next(err);
  }
};