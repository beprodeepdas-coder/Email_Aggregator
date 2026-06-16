import { Router } from 'express';
import multer from 'multer';
import { authenticate } from '../middlewares/auth.middleware';
import { enqueueSendJobHandler } from '../controllers/send.controller';

const router = Router();

// Store files in memory for now — Phase 6 will move this to disk/S3
// 25MB limit per file, max 10 files
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 25 * 1024 * 1024, // 25MB
    files: 10,
  },
});

router.post(
  '/',
  authenticate,
  upload.array('attachments', 10),
  enqueueSendJobHandler
);

export default router;