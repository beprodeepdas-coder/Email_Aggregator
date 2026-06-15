// src/queue/queues.ts

export const QUEUES = {
  SYNC_MAIL:           'sync_mail',
  SEND_MAIL:           'send_mail',
  PROCESS_ATTACHMENT:  'process_attachment', // Phase 6 — reserved
} as const;

export const DEAD_LETTER_QUEUES = {
  SYNC_MAIL:  'sync_mail.dlq',
  SEND_MAIL:  'send_mail.dlq',
} as const;

export const EXCHANGES = {
  DEAD_LETTER: 'dead_letter',
} as const;