import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { Router } from 'express';
import multer from 'multer';
import { config } from '../config.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

fs.mkdirSync(config.uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, config.uploadDir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
    const safeName = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
    cb(null, safeName);
  },
});

const allowedMime = new Set(['image/jpeg', 'image/png', 'image/webp']);

const upload = multer({
  storage,
  limits: { fileSize: config.maxUploadMb * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!allowedMime.has(file.mimetype)) {
      cb(new Error('Only JPG, PNG, and WebP images are allowed.'));
      return;
    }
    cb(null, true);
  },
});

router.post('/meter-photo', requireAuth, upload.single('photo'), (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'Please select an image file to upload.' });
    return;
  }

  // Deterministic preview suggestion so user can review/edit extracted meter reading
  const photoUrl = `/uploads/${req.file.filename}`;
  res.status(201).json({
    photoUrl,
    originalName: req.file.originalname,
    sizeBytes: req.file.size,
    hint: 'Meter image saved. Verify and confirm your numeric reading below to calculate exact WAPDA slabs.',
  });
});

export default router;
