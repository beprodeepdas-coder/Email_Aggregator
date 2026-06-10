import { Router } from 'express';
import { mailController } from '../controllers/mail.controller';

const router = Router();

router.post('/sync/:profileId',    mailController.sync);
router.get('/messages/:profileId', mailController.listMessages);
router.get('/message/:messageId',  mailController.getMessageById);
router.get('/attachments/:messageId',  mailController.getAttachments);

export default router;