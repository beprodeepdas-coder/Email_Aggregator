import { Router } from 'express';
import { syncController } from '../controllers/sync.controller';
import { authenticate } from '../middlewares/auth.middleware';

const router = Router();

router.use(authenticate);

router.post('/', syncController.syncAll);
router.post('/:profileId', syncController.syncOne);
router.get('/:profileId/messages', syncController.listMessages);

export default router;