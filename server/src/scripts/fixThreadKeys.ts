// scripts/fixThreadKeys.ts
import dotenv from 'dotenv';
dotenv.config();
import mongoose from 'mongoose';
import Message from '../models/message.model';
import { resolveThreadKey } from '../services/ThreadResolver';

const run = async () => {
  await mongoose.connect(process.env.CONNECTION_URI!);

  const messages = await Message.find({});
  let fixed = 0;

  for (const msg of messages) {
    const correctKey = resolveThreadKey(
      msg.messageId,
      msg.inReplyTo,
      msg.references
    );

    if (msg.threadKey !== correctKey) {
      await Message.updateOne({ _id: msg._id }, { $set: { threadKey: correctKey } });
      fixed++;
    }
  }

  console.log(`Fixed ${fixed} messages`);
  await mongoose.disconnect();
};

run();