// import {Router} from "express";
// import { authController } from "../controllers/auth.controller";

// const authRouter = Router();

// authRouter.get("/google", authController.getAuthUrl);
// authRouter.get("/google/callback", authController.googleCallback);
// authRouter.post("/logout", authController.logout);
    
// export default authRouter;

import { Router } from 'express';
import { register, login, getMe } from '../controllers/auth.controller';
import { authenticate } from '../middlewares/auth.middleware';
import gmailAuthRouter from './gmailAuth.route';

const router = Router();

router.post('/register', register);
router.post('/login', login);
router.use('/gmail', gmailAuthRouter);
router.get('/me', authenticate, getMe);  // protected — requires token

export default router;