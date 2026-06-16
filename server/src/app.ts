// src/app.ts

import * as dotenv from "dotenv";
if (!process.env.NODE_ENV) {
    dotenv.config({ path: `.env.production` });
} else {
    dotenv.config({ path: `.env.${process.env.NODE_ENV}` });
}

import path from "path";
import cors from "cors";
import morgan from "morgan";
import express from "express";
import swaggerUi from "swagger-ui-express";

import { connect, getConnectionState, isValidConnectionURI } from "./config/db.config";
import { swaggerSpec } from "./config/swagger.config";
import { mainRouter } from "./routes/main.route";
import { logger } from "./utils/logger.util";
import { errorHandler } from "./middlewares/error.middleware";
import { attachmentRepository } from "./repositories/attachment.repo";
import { AttachmentService } from "./services/AttachmentService";
import mongoose from "mongoose";

const PROJECT_NAME = String(process.env.PROJECT_NAME);
const MONGO_URI    = String(process.env.CONNECTION_URI);
const BASE_URL     = String(process.env.BASE_URL) || "http://127.0.0.1";
const PORT         = Number(process.env.PORT);

if (!isValidConnectionURI(MONGO_URI)) {
    console.log("Error: Invalid MongoDB Connection URI");
    process.exit(0);
}

const app: express.Application = express();
app.disable("x-powered-by");

app.use(cors());
app.use(express.json());
app.use(morgan("combined"));
app.use(express.urlencoded({ extended: true }));

app.get("/status", (_req, res) =>
    res.send(`${PROJECT_NAME} server started on ${new Date()}`)
);

app.get("/docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));


app.use("/", mainRouter);
app.use(errorHandler);

app.listen(PORT, async () => {
    const db = await connect(MONGO_URI);

    if (String(process.env.NODE_ENV) !== "test") {
        console.log(`${getConnectionState(db.connection.readyState)} to the database`);
        console.log(`Listening on ${BASE_URL}:${PORT}...`);
        logger.info(`Listening on ${BASE_URL}:${PORT}...`);
    }

    app.emit("ready");
});

export { app };