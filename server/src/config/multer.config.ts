import { randomBytes } from "crypto";
import { Request } from "express";
import multer from "multer";
import { existsSync, mkdirSync } from "fs";
import { logger } from "../utils/logger.util";

// Allowed MIME types for uploaded files
const allowedMimeTypes = [
    "image/png",
    "image/jpg",
    "image/jpeg",
    "image/tiff",
    "image/gif",
    "application/pdf",
];

// Multer disk storage options
const storageOptions: multer.DiskStorageOptions = {
    destination: (_req: Request, _file: Express.Multer.File, cb) => {
        // Ensure that the 'uploads' directory exists before saving files
        const uploadDir = "./uploads/";
        if (!existsSync(uploadDir)) {
            mkdirSync(uploadDir);
        }
        cb(null, uploadDir);
    },
    filename: (_req: Request, file: Express.Multer.File, cb) => {
        // Generate a unique filename with random bytes and replace spaces with hyphens
        cb(null, randomBytes(3).toString("hex") + "-" + file.originalname);
    },
};

// Multer options for file upload
const uploadOptions: multer.Options = {
    storage: multer.diskStorage(storageOptions),
    limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB file size limit
    fileFilter: (_req: Request, file: Express.Multer.File, cb) => {
        // Check if the file MIME type is allowed
        if (allowedMimeTypes.includes(file.mimetype.toLowerCase())) {
            cb(null, true);
        } else {
            // Log the invalid file details
            logger.error(
                `Invalid file: MIME type - ${file.mimetype}, Size - ${file.size}`
            );
            cb(null, false);
            // Create a custom error and pass it to the callback
            const err = new Error("Only Images and PDFs allowed!");
            err.name = "ExtensionError";
            return cb(err);
        }
    },
};

// Create a multer instance with the specified options
const upload = multer(uploadOptions);

// Export the multer instance for use in other modules
export { upload };
