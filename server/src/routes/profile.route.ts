import { Router } from 'express';
import { addImapProfile, deleteProfile, getProfile, listProfiles } from '../controllers/profile.controller';
import { authenticate } from '../middlewares/auth.middleware';

const router = Router();

router.use(authenticate);

router.post('/imap', addImapProfile);
router.get('/', listProfiles);
router.get('/:profileId', getProfile);
router.delete('/:profileId', deleteProfile);

export default router;