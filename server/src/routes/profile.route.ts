import { Router } from 'express';
import { profileController } from '../controllers/profile.controller';

const router = Router();

router.get('/', profileController.listProfiles);

export default router;