import express, { Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import path from 'path';
import { env } from './config/env';
import { apiRateLimiter } from './middleware/rateLimit';
import { csrfProtection } from './middleware/auth';
import { errorHandler } from './utils/errors';

import authRoutes from './routes/authRoutes';
import userRoutes from './routes/userRoutes';
import farmRoutes from './routes/farmRoutes';
import animalRoutes from './routes/animalRoutes';
import breedRoutes from './routes/breedRoutes';
import healthRoutes from './routes/healthRoutes';
import vaccinationRoutes from './routes/vaccinationRoutes';
import medicalRecordRoutes from './routes/medicalRecordRoutes';
import insightsRoutes from './routes/insightsRoutes';
import alertsRoutes from './routes/alertsRoutes';
import milkRoutes from './routes/milkRoutes';
import vetRoutes from './routes/vetRoutes';
import reportsRoutes from './routes/reportsRoutes';
import settingsRoutes from './routes/settingsRoutes';
import sensorRoutes from './routes/sensorRoutes';

export function createApp() {
  const app = express();

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || origin === env.clientUrl || origin.startsWith('http://localhost:') || origin.startsWith('http://127.0.0.1:')) {
          return callback(null, true);
        }
        return callback(new Error(`Origin ${origin} not allowed by CORS`));
      },
      credentials: true,
    })
  );

  app.use(cookieParser());
  app.use(express.json({ limit: '15mb' }));
  app.use(express.urlencoded({ extended: true, limit: '15mb' }));
  app.use('/api', apiRateLimiter);
  app.use('/api', csrfProtection);

  // Serve locally uploaded files when Cloudinary fallback is active
  app.use('/uploads', express.static(path.resolve(process.cwd(), 'uploads')));

  // Healthcheck
  app.get('/api/healthcheck', (_req: Request, res: Response) => {
    res.json({
      status: 'ONLINE',
      service: 'AI Livestock Intelligence Platform API',
      version: '3.5.0',
      timestamp: new Date().toISOString(),
    });
  });

  // Mount API routes
  app.use('/api/auth', authRoutes);
  app.use('/api/users', userRoutes);
  app.use('/api/farms', farmRoutes);
  app.use('/api/animals', animalRoutes);
  app.use('/api/breeds', breedRoutes);
  app.use('/api/breed-identification', breedRoutes);
  app.use('/api/health', healthRoutes);
  app.use('/api/health-scans', healthRoutes);
  app.use('/api/vaccinations', vaccinationRoutes);
  app.use('/api/medical-records', medicalRecordRoutes);
  app.use('/api/ai-insights', insightsRoutes);
  app.use('/api/alerts', alertsRoutes);
  app.use('/api/notifications', alertsRoutes);
  app.use('/api/milk-production', milkRoutes);
  app.use('/api/veterinarian', vetRoutes);
  app.use('/api/consultations', vetRoutes);
  app.use('/api/reports', reportsRoutes);
  app.use('/api/settings', settingsRoutes);
  app.use('/api/sensors', sensorRoutes);

  app.use(errorHandler);
  return app;
}
