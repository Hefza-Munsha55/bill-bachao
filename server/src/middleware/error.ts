import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';

export function errorHandler(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      res.status(400).json({ error: 'Image is too large. Maximum allowed size is 5 MB.' });
      return;
    }
    res.status(400).json({ error: err.message });
    return;
  }

  if (err.message === 'Only JPG, PNG, and WebP images are allowed.') {
    res.status(400).json({ error: err.message });
    return;
  }

  console.error('[API Error]', err);
  res.status(500).json({ error: 'Internal server error. Please try again.' });
}
