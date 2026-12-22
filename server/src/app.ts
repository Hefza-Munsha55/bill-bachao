import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { config } from './config.js';
import { errorHandler } from './middleware/error.js';
import authRoutes from './routes/auth.js';
import platesRoutes from './routes/plates.js';
import readingsRoutes from './routes/readings.js';
import quotationsRoutes from './routes/quotations.js';
import dashboardRoutes from './routes/dashboard.js';
import uploadsRoutes from './routes/uploads.js';
import notificationsRoutes from './routes/notifications.js';
import contactRoutes from './routes/contact.js';
import { calculateSolarSystem, calculateWapdaBill, WAPDA_SLABS } from './utils/solar.js';

export function createApp() {
  const app = express();

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  const allowedOrigins = config.clientOrigin
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin) || !config.isProd) {
          callback(null, true);
          return;
        }
        callback(new Error('Not allowed by CORS'));
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  fs.mkdirSync(config.uploadDir, { recursive: true });
  app.use('/uploads', express.static(config.uploadDir));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'bill-bachao-api', timestamp: new Date().toISOString() });
  });

  // Public helper endpoint for WAPDA slabs & calculator preview
  app.get('/api/solar/slabs', (_req, res) => {
    res.json({
      slabs: WAPDA_SLABS.map((s) => ({
        label: s.label,
        min: s.min,
        max: s.max,
        rate: s.rate,
      })),
    });
  });

  app.get('/api/solar/estimate', (req, res) => {
    const units = Number(req.query.units);
    if (!Number.isFinite(units) || units <= 0) {
      res.status(400).json({ error: 'Query parameter "units" must be a positive number.' });
      return;
    }
    const wattage = req.query.wattage ? Number(req.query.wattage) : undefined;
    const pricePkr = req.query.pricePkr ? Number(req.query.pricePkr) : undefined;
    res.json({
      bill: calculateWapdaBill(units),
      solar: calculateSolarSystem({
        unitsPerMonth: units,
        plateWattage: wattage,
        platePricePkr: pricePkr,
      }),
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/plates', platesRoutes);
  app.use('/api/readings', readingsRoutes);
  app.use('/api/quotations', quotationsRoutes);
  app.use('/api/dashboard', dashboardRoutes);
  app.use('/api/uploads', uploadsRoutes);
  app.use('/api/notifications', notificationsRoutes);
  app.use('/api/contact', contactRoutes);

  // Serve built React SPA in production unified deployment
  const clientDist = path.resolve(process.cwd(), '..', 'client', 'dist');
  const altClientDist = path.resolve(process.cwd(), 'client', 'dist');
  const staticDist = fs.existsSync(clientDist) ? clientDist : fs.existsSync(altClientDist) ? altClientDist : null;

  if (staticDist && config.isProd) {
    app.use(express.static(staticDist));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) {
        next();
        return;
      }
      res.sendFile(path.join(staticDist, 'index.html'));
    });
  }

  app.use('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  app.use(errorHandler);
  return app;
}
