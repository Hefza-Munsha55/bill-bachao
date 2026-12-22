import path from 'node:path';
import dotenv from 'dotenv';

dotenv.config();

export const config = {
  port: Number(process.env.PORT || 4000),
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  jwtSecret:
    process.env.JWT_SECRET ||
    'dev-only-bill-bachao-secret-change-in-production-9f8e7d6c5b4a',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  dbPath: process.env.DB_PATH || path.resolve(process.cwd(), 'data', 'bill-bachao.db'),
  uploadDir: process.env.UPLOAD_DIR || path.resolve(process.cwd(), 'uploads'),
  maxUploadMb: Number(process.env.MAX_UPLOAD_MB || 5),
};
