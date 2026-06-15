// src/services/AttachmentService.ts
//
// Owns all disk I/O for attachments. The IMAP provider and attachmentJob
// both go through this — neither touches fs directly.

import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import mongoose from 'mongoose';
import { attachmentRepository } from '../repositories/attachment.repo';
import { IAttachment } from '../models/attachment.model';

// Resolved at startup — always relative to the compiled server root.
// Adjust if your tsconfig outDir puts the build elsewhere.
const UPLOADS_ROOT = path.resolve(__dirname, '..', '..', 'uploads', 'attachments');

export const ONE_MB = 1 * 1024 * 1024;

export const AttachmentService = {

  /**
   * Ensures the uploads root directory exists.
   * Call once at worker/app startup.
   */
  ensureUploadsRoot: async (): Promise<void> => {
    await fs.mkdir(UPLOADS_ROOT, { recursive: true });
  },

  /**
   * Writes a buffer to disk under:
   *   uploads/attachments/{profileId}/{messageObjectId}/{filename}
   *
   * Performs SHA-256 deduplication before writing:
   * if an existing attachment already has the same hash, we skip the write
   * and return the existing storagePath instead.
   *
   * Returns { storagePath, sha256 }
   */
  writeToDisk: async (
    buffer: Buffer,
    profileId: mongoose.Types.ObjectId,
    messageId: mongoose.Types.ObjectId,
    filename: string
  ): Promise<{ storagePath: string; sha256: string }> => {

    const sha256 = crypto
      .createHash('sha256')
      .update(buffer)
      .digest('hex');

    // Dedup check
    const existing = await attachmentRepository.findByHash(sha256);
    if (existing?.storagePath) {
      return { storagePath: existing.storagePath, sha256 };
    }

    // Build directory + file path
    const dir = path.join(UPLOADS_ROOT, profileId.toString(), messageId.toString());
    await fs.mkdir(dir, { recursive: true });

    // Sanitize filename to prevent path traversal
    const safeFilename = path.basename(filename).replace(/[^a-zA-Z0-9._-]/g, '_');
    const filePath = path.join(dir, safeFilename);

    await fs.writeFile(filePath, buffer);

    // Return a relative path for storage in MongoDB — avoids hardcoding absolute paths
    const storagePath = path.relative(UPLOADS_ROOT, filePath);

    return { storagePath, sha256 };
  },

  /**
   * Returns the absolute path for a storagePath stored in MongoDB.
   * Use this in Express to stream the file to the client.
   */
  resolveAbsolutePath: (storagePath: string): string => {
    return path.join(UPLOADS_ROOT, storagePath);
  },

  /**
   * Creates an Attachment document for a small attachment (<1 MB) or inline
   * attachment and writes it to disk immediately during sync.
   *
   * Status will be 'stored_inline' after this call.
   */
  storeInline: async (opts: {
    buffer: Buffer;
    profileId: mongoose.Types.ObjectId;
    messageId: mongoose.Types.ObjectId;
    filename: string;
    mimeType: string;
    size: number;
    disposition: 'attachment' | 'inline';
    contentId?: string;
  }): Promise<IAttachment> => {

    const { storagePath, sha256 } = await AttachmentService.writeToDisk(
      opts.buffer,
      opts.profileId,
      opts.messageId,
      opts.filename
    );

    return attachmentRepository.create({
      messageId: opts.messageId,
      profileId: opts.profileId,
      filename: opts.filename,
      mimeType: opts.mimeType,
      size: opts.size,
      disposition: opts.disposition,
      contentId: opts.contentId,
      status: 'stored_inline',
      storagePath,
      sha256,
    });
  },

  /**
   * Creates an Attachment document for a large attachment (>=1 MB).
   * Metadata only — no disk write. The attachmentJob handles the actual fetch.
   *
   * Status will be 'pending_fetch' after this call.
   */
  registerPendingFetch: async (opts: {
    profileId: mongoose.Types.ObjectId;
    messageId: mongoose.Types.ObjectId;
    filename: string;
    mimeType: string;
    size: number;
    disposition: 'attachment' | 'inline';
    contentId?: string;
  }): Promise<IAttachment> => {

    return attachmentRepository.create({
      messageId: opts.messageId,
      profileId: opts.profileId,
      filename: opts.filename,
      mimeType: opts.mimeType,
      size: opts.size,
      disposition: opts.disposition,
      contentId: opts.contentId,
      status: 'pending_fetch',
    });
  },
};