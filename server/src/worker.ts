// src/worker.ts

import * as dotenv from "dotenv";
if (!process.env.NODE_ENV) {
    dotenv.config({ path: `.env.production` });
} else {
    dotenv.config({ path: `.env.${process.env.NODE_ENV}` });
}

import mongoose from "mongoose";
import { connectQueue, closeQueue } from "./queue/connection";
import { QUEUES } from "./queue/queues";
import { handleSyncJob } from "./queue/jobs/syncJob";
import { handleSendJob } from "./queue/jobs/sendJob";
import { registerConsumer } from "./queue/consumer";

const startWorker = async () => {
    console.log("[Worker] Starting...");

    await mongoose.connect(
        process.env.CONNECTION_URI || "mongodb://localhost:27017/email_aggregator"
    );
    console.log("[Worker] MongoDB connected");

    const channel = await connectQueue();
    console.log("[Worker] RabbitMQ connected");

    registerConsumer(channel, QUEUES.SYNC_MAIL, handleSyncJob);
    registerConsumer(channel, QUEUES.SEND_MAIL, handleSendJob);

    console.log("[Worker] Listening on queues:", Object.values(QUEUES).join(", "));

    const shutdown = async (signal: string) => {
        console.log(`[Worker] ${signal} received — shutting down`);
        await closeQueue();
        await mongoose.disconnect();
        process.exit(0);
    };

    process.on("SIGINT", () => shutdown("SIGINT"));
    process.on("SIGTERM", () => shutdown("SIGTERM"));
};

startWorker().catch((err) => {
    console.error("[Worker] Fatal startup error:", err);
    process.exit(1);
});