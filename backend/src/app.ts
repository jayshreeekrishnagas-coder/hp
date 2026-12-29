import express, { Application } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import mongoose from 'mongoose';
import routes from './routes';
import { ensureDbConnected, getLastDbError } from './config/db';
import { apiRateLimiter } from './middleware/rateLimiter';
import { errorHandler } from './middleware/errorHandler';

export const createApp = (): Application => {
  const app = express();

  // Trust Vercel / reverse-proxy headers (required for express-rate-limit)
  app.set('trust proxy', 1);

  // Security middleware
  app.use(helmet());
  app.use(
    cors({
      origin: '*', // Configurable in production
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );

  // General rate limiter
  app.use(apiRateLimiter);

  // Request parsing
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  // Logging
  if (process.env.NODE_ENV !== 'test') {
    app.use(morgan('combined'));
  }

  // Root & health routes (accessible without DB requirement)
  app.get('/', (_req, res) => {
    res.status(200).json({
      success: true,
      service: 'Shree Krishna Gas Agency API',
      health: '/api/health',
      dbReadyState: mongoose.connection.readyState,
    });
  });

  app.get('/health', (_req, res) => {
    res.status(200).json({
      status: 'healthy',
      service: 'Shree Krishna Gas Agency Backend',
      dbReadyState: mongoose.connection.readyState,
      timestamp: new Date().toISOString(),
    });
  });

  // Lazily ensure MongoDB connection on serverless cold starts and fail fast if unavailable
  app.use('/api', async (req, res, next) => {
    if (req.path === '/health') {
      return next();
    }
    try {
      await ensureDbConnected();
      if (mongoose.connection.readyState !== 1) {
        console.error(
          `[App] Database unavailable (readyState=${mongoose.connection.readyState}): ${getLastDbError() || 'unknown'}`
        );
        res.status(503).json({
          success: false,
          message:
            'Database connection is temporarily busy or unavailable. Please try again in a moment.',
        });
        return;
      }
      next();
    } catch (err) {
      next(err);
    }
  });

  // API Routes
  app.use('/api', routes);

  // Centralized error handler
  app.use(errorHandler);

  return app;
};

const app = createApp();
export default app;
