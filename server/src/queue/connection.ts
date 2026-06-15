// src/queue/connection.ts

import amqp, { Connection, Channel, ChannelModel } from 'amqplib';
import { QUEUES, DEAD_LETTER_QUEUES, EXCHANGES } from './queues';

// 💡 FIXED: Track the raw model wrapper and the actual amqp interfaces natively
let channelModel: ChannelModel | null = null;
let connection: Connection | null = null;
let channel: Channel | null = null;

const AMQP_URL = process.env.AMQP_URL || 'amqp://localhost:5672'; 

// ─── Connect & Assert Queues ──────────────────────────────────────────────────
// Called once on startup — both from server.ts and worker.ts
// Idempotent: safe to call multiple times (amqplib asserts, not creates)

export const connectQueue = async (): Promise<Channel> => {
  if (channel) return channel;

  channelModel = await amqp.connect(AMQP_URL);
  if (!channelModel) throw new Error('Failed to establish RabbitMQ connection model');
  
  connection = channelModel.connection;
  channel = await channelModel.createChannel();

  // ── Dead letter exchange ─────────────────────────────────────────────────
  await channel.assertExchange(EXCHANGES.DEAD_LETTER, 'direct', { durable: true });

  // ── Dead letter queues ───────────────────────────────────────────────────
  await channel.assertQueue(DEAD_LETTER_QUEUES.SYNC_MAIL, { durable: true });
  await channel.assertQueue(DEAD_LETTER_QUEUES.SEND_MAIL, { durable: true });

  await channel.bindQueue(
    DEAD_LETTER_QUEUES.SYNC_MAIL,
    EXCHANGES.DEAD_LETTER,
    QUEUES.SYNC_MAIL
  );
  await channel.bindQueue(
    DEAD_LETTER_QUEUES.SEND_MAIL,
    EXCHANGES.DEAD_LETTER,
    QUEUES.SEND_MAIL
  );

  // ── Main queues with DLQ routing ─────────────────────────────────────────
  await channel.assertQueue(QUEUES.SYNC_MAIL, {
    durable: true,
    arguments: {
      'x-dead-letter-exchange': EXCHANGES.DEAD_LETTER,
      'x-dead-letter-routing-key': QUEUES.SYNC_MAIL,
    },
  });

  await channel.assertQueue(QUEUES.SEND_MAIL, {
    durable: true,
    arguments: {
      'x-dead-letter-exchange': EXCHANGES.DEAD_LETTER,
      'x-dead-letter-routing-key': QUEUES.SEND_MAIL,
    },
  });

  // Process one message at a time per worker
  await channel.prefetch(1);

  console.log('[Queue] Connected and queues asserted');

  // Graceful shutdown listener assignment
  connection.on('error', (err: any) => {
    console.error('[Queue] Connection error:', err.message);
  });
  connection.on('close', () => {
    console.warn('[Queue] Connection closed — worker will need restart');
    channel = null;
    connection = null;
    channelModel = null;
  });

  return channel;
};

// 💡 FIXED: Safely returns a real Channel instance or triggers connection setup
export const getChannel = async (): Promise<Channel> => {
  if (!channel) return connectQueue();
  return channel;
};

export const closeQueue = async (): Promise<void> => {
  try {
    const activeChannel = channel;
    const activeModel = channelModel;

    channel = null;
    connection = null;
    channelModel = null;

    if (activeChannel) await activeChannel.close();
    if (activeModel) await activeModel.close();
  } catch {
    // ignore close errors on shutdown
  }
};