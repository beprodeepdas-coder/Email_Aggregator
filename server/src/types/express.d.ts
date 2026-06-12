// src/types/express.d.ts

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: import('mongoose').Types.ObjectId;
        email: string;
        displayName?: string;
      };
    }
  }
}

export {};