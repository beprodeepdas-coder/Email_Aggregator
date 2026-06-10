import {Router} from "express";
import { authController } from "../controllers/auth.controller";

const authRouter = Router();

authRouter.get("/google", authController.getAuthUrl);
authRouter.get("/google/callback", authController.googleCallback);
authRouter.post("/logout", authController.logout);
    
export default authRouter;