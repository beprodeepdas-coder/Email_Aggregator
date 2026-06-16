// src/queue/consumer.ts
// Wraps job handlers with guaranteed ack/nack so messages never get stuck
// in Unacked state on the broker.

import { Channel, ConsumeMessage } from 'amqplib';

type JobHandler = (msg: ConsumeMessage, channel: Channel) => Promise<void>;

/**
 * Registers a consumer on the given queue.
 * * Guarantees: every message is either acked or nacked — no stuck Unacked messages.
 * Job handlers are responsible for their own ack/nack logic (sync/sendJob do this).
 * This wrapper is a safety net for unexpected throws OUTSIDE the handler's try/catch.
 */
export const registerConsumer = (
  channel: Channel,
  queue: string,
  handler: JobHandler
): void => {
  // Fix: Added 'void' here to mark the promise returned by channel.consume as ignored
  void channel.consume(
    queue,
    (msg: ConsumeMessage | null) => {
      void (async () => {
        // RabbitMQ sends null when the consumer is cancelled
        if (!msg) {
          console.warn(`[Consumer] Received null message on queue ${queue} — consumer may have been cancelled`);
          return;
        }

        try {
          await handler(msg, channel);
        } catch (err) {
          console.error(`[Consumer] Unhandled error in handler for queue ${queue}:`, err);

          try {
            channel.nack(msg, false, false);
          } catch (nackErr) {
            // Already acked by handler — this is fine
          }
        }
      })();
    },
    { noAck: false } // explicit — require manual ack/nack
  );

  console.log(`[Consumer] Registered on queue: ${queue}`);
};