import { Request, Response, Router } from "express";
import { GenerateResponse } from "../utils/response.creator";
import userRouter from "./user.route";
import authRouter from "./auth.route";
import profileRoutes from "./profile.route";
import mailRouter from "./mail.route";
import sendRouter from "./send.route";

const mainRouter: Router = Router();

// Add routes defined in other files below.

mainRouter.use("/user", userRouter);
mainRouter.use("/auth", authRouter); 
mainRouter.use('/profiles', profileRoutes);
mainRouter.use('/mail', mailRouter);
mainRouter.use('/send', sendRouter);

mainRouter.use((req: Request, res: Response) => {
    GenerateResponse(res, 404);
});

export { mainRouter };
