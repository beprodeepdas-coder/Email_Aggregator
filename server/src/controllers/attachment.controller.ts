// src/controllers/attachment.controller.ts

import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { Attachment } from '../models/attachment.model';
import { AttachmentService } from '../services/AttachmentService';
import { GenerateResponse } from '../utils/response.creator';

export const attachmentController = {

  // GET /attachments/message/:messageId
  // Returns all attachment metadata for a given message.
  // Frontend uses this to render the attachment list — no binaries here.
  listByMessage: async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { messageId } = req.params;

      if (!mongoose.Types.ObjectId.isValid(messageId)) {
        GenerateResponse(res, 400, 'Invalid message ID');
        return;
      }

      const attachments = await Attachment.find({
        messageId: new mongoose.Types.ObjectId(messageId),
      }).select('-__v').lean();

      res.json({ attachments });
    } catch (err) {
      next(err);
    }
  },

  // GET /attachments/:id/download
  // Streams the attachment binary to the client.
  download: async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;

      if (!mongoose.Types.ObjectId.isValid(id)) {
        GenerateResponse(res, 400, 'Invalid attachment ID');
        return;
      }

      const doc = await Attachment.findById(id);

      if (!doc) {
        GenerateResponse(res, 404, 'Attachment not found');
        return;
      }

      if (doc.status !== 'available' && doc.status !== 'stored_inline') {
        res.status(409).json({
          error: 'Attachment not yet available',
          status: doc.status,
        });
        return;
      }

      if (!doc.storagePath) {
        GenerateResponse(res, 500, 'Attachment has no storage path');
        return;
      }

      const absolutePath = AttachmentService.resolveAbsolutePath(doc.storagePath);

      res.setHeader('Content-Type', doc.mimeType);
      res.setHeader(
        'Content-Disposition',
        `${doc.disposition}; filename="${encodeURIComponent(doc.filename)}"`
      );
      res.setHeader('Content-Length', doc.size);

      res.sendFile(absolutePath, (err) => {
        if (err) next(err);
      });
    } catch (err) {
      next(err);
    }
  },
};