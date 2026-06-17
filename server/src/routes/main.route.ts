import { Request, Response, Router } from "express";
import { GenerateResponse } from "../utils/response.creator";
import userRouter from "./user.route";
import authRouter from "./auth.route";
import profileRoutes from "./profile.route";
import syncRouter from "./sync.route";
import sendRouter from "./send.route";
import searchRouter from "./search.route";
import attachmentRouter from "./attachment.route";
import activityRouter   from './activity.route';

const mainRouter: Router = Router();

// Add routes defined in other files below.

mainRouter.use("/user", userRouter);
mainRouter.use("/auth", authRouter); 
mainRouter.use('/profiles', profileRoutes); 
mainRouter.use('/sync', syncRouter);
mainRouter.use('/send', sendRouter);
mainRouter.use('/search', searchRouter);
mainRouter.use("/attachments", attachmentRouter);
mainRouter.use('/activities',  activityRouter);

// 404 handler for undefined routes

mainRouter.use((req: Request, res: Response) => {
    GenerateResponse(res, 404);
});

export { mainRouter };
