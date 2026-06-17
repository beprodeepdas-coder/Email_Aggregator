// src/routes/activity.route.ts

import { Router } from 'express';
import { activityController } from '../controllers/activity.controller';
import { authenticate } from '../middlewares/auth.middleware';

const router = Router();

router.use(authenticate);

router.get('/', activityController.list);

export default router;