// src/routes/attachment.route.ts

import { Router } from 'express';
import { attachmentController } from '../controllers/attachment.controller';
import { authenticate } from '../middlewares/auth.middleware';

const router = Router();

router.use(authenticate);

router.get('/message/:messageId', attachmentController.listByMessage);
router.get('/:id/download',       attachmentController.download);

export default router;