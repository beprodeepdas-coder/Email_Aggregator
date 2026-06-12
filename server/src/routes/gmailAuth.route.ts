import { Router } from 'express';
import { authenticate } from '../middlewares/auth.middleware';
import { gmailOAuthCallback, initiateGmailOAuth } from '../controllers/gmailAuth.controller';

const router = Router();

// Initiate — user must be logged in
router.get('/', authenticate, initiateGmailOAuth);

// Callback — called by Google, no auth middleware
// Google doesn't send a Bearer token — it sends `code` and `state`
router.get('/callback', gmailOAuthCallback);

export default router;