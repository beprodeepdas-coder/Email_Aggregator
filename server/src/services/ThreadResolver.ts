// src/services/ThreadResolver.ts

export const resolveThreadKey = (
  messageId: string,
  inReplyTo?: string,
  references?: string[]
): string => {
  // Normalize: strip angle brackets, trim whitespace
  const normalize = (id: string) => id.replace(/[<>]/g, '').trim();

  if (references && references.length > 0) {
    const first = normalize(references[0]);
    if (first) return first;
  }

  if (inReplyTo) {
    const normalized = normalize(inReplyTo);
    if (normalized) return normalized;
  }

  return normalize(messageId);
};