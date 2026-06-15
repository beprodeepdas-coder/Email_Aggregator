// src/worker.ts
// Run as a separate process: npx ts-node src/worker.ts
// In production: node build/worker.js

import * as dotenv from "dotenv";
if (!process.env.NODE_ENV) {
    dotenv.config({ path: `.env.production` });
} else {
    dotenv.config({ path: `.env.${process.env.NODE_ENV}` });
}
import mongoose from "mongoose";
import { connectQueue, closeQueue, getChannel } from "./queue/connection";
import { QUEUES } from "./queue/queues";
import { handleSyncJob } from "./queue/jobs/syncJob";
import { handleSendJob } from "./queue/jobs/sendJob";

const startWorker = async () => {
    console.log("[Worker] Starting...");

    // ── MongoDB ────────────────────────────────────────────────────────────
    await mongoose.connect(process.env.CONNECTION_URI || "mongodb://localhost:27017/email_aggregator");
    console.log("[Worker] MongoDB connected");

    // ── RabbitMQ ───────────────────────────────────────────────────────────
    const channel = await connectQueue();
    console.log("[Worker] RabbitMQ connected");

    // ── Consumers ──────────────────────────────────────────────────────────
    channel.consume(QUEUES.SYNC_MAIL, (msg) => {
        if (!msg) return;
        handleSyncJob(msg, channel).catch((err) => {
            console.error("[Worker] Unhandled error in syncJob handler:", err);
        });
    });

    channel.consume(QUEUES.SEND_MAIL, (msg) => {
        if (!msg) return;
        handleSendJob(msg, channel).catch((err) => {
            console.error("[Worker] Unhandled error in sendJob handler:", err);
        });
    });

    console.log(
        "[Worker] Listening on queues:",
        Object.values(QUEUES).join(", ")
    );

    // ── Graceful shutdown ──────────────────────────────────────────────────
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
