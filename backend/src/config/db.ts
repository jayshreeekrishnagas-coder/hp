import mongoose from 'mongoose';
import { env } from './env';

let isConnecting = false;
let retryTimer: NodeJS.Timeout | null = null;
let dbConnectPromise: Promise<void> | null = null;

export const connectDB = async (): Promise<void> => {
  if (mongoose.connection.readyState === 1 || isConnecting) {
    return;
  }

  isConnecting = true;
  try {
    const conn = await mongoose.connect(env.MONGODB_URI, {
      maxPoolSize: 20,
      serverSelectionTimeoutMS: 15000,
      socketTimeoutMS: 45000,
    });
    if (retryTimer) {
      clearTimeout(retryTimer);
      retryTimer = null;
    }
    console.log(`[MongoDB] Connected successfully to ${conn.connection.host}/${conn.connection.name}`);
  } catch (error) {
    console.error('[MongoDB] Connection error:', error);
    if (env.NODE_ENV === 'production' && !process.env.VERCEL) {
      process.exit(1);
    }
    // Auto-retry in local dev if initial Atlas handshake fails or times out
    if (!process.env.VERCEL && !retryTimer) {
      retryTimer = setTimeout(() => {
        retryTimer = null;
        connectDB();
      }, 5000);
    }
  } finally {
    isConnecting = false;
  }
};

/**
 * Serverless-safe lazy DB connector (ensures cold starts connect before handling /api requests)
 */
export const ensureDbConnected = async (): Promise<void> => {
  if (mongoose.connection.readyState === 1) return;
  if (!dbConnectPromise) {
    dbConnectPromise = connectDB().finally(() => {
      if (mongoose.connection.readyState !== 1) {
        dbConnectPromise = null;
      }
    });
  }
  await dbConnectPromise;
};

mongoose.connection.on('disconnected', () => {
  console.warn('[MongoDB] Disconnected from database');
});

mongoose.connection.on('error', (err) => {
  console.error('[MongoDB] Runtime error:', err);
});
