import express, { Application } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import mongoose from 'mongoose';
import routes from './routes';
import { apiRateLimiter } from './middleware/rateLimiter';
import { errorHandler } from './middleware/errorHandler';

export const createApp = (): Application => {
  const app = express();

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

  // Fail fast with a clear message if database is disconnected (except /api/health)
  app.use('/api', (req, res, next) => {
    if (req.path === '/health' || mongoose.connection.readyState === 1) {
      return next();
    }
    res.status(503).json({
      success: false,
      message: 'Database is not connected. Please start MongoDB and restart/retry.',
    });
  });

  // API Routes
  app.use('/api', routes);

  // Centralized error handler
  app.use(errorHandler);

  return app;
};
