import mongoose from 'mongoose';
import { env } from './env';

let activeConnectPromise: Promise<void> | null = null;
let retryTimer: NodeJS.Timeout | null = null;
let lastDbError: string | null = null;

const isServerless = Boolean(process.env.VERCEL);

const MONGOOSE_OPTIONS: mongoose.ConnectOptions = {
  maxPoolSize: isServerless ? 5 : 20,
  minPoolSize: 0,
  maxIdleTimeMS: isServerless ? 10000 : 30000,
  serverSelectionTimeoutMS: isServerless ? 8000 : 15000,
  connectTimeoutMS: 8000,
  socketTimeoutMS: 30000,
};

const isConnected = (): boolean => Number(mongoose.connection.readyState) === 1;

export const getLastDbError = (): string | null => lastDbError;

export const connectDB = async (): Promise<void> => {
  if (isConnected()) {
    lastDbError = null;
    return;
  }

  // Always share an in-flight connection promise so concurrent cold-start requests wait properly
  if (activeConnectPromise) {
    await activeConnectPromise;
    return;
  }

  activeConnectPromise = (async () => {
    try {
      // Clean up half-closed disconnecting state before establishing a fresh socket
      if (mongoose.connection.readyState === 3) {
        try {
          await mongoose.disconnect();
        } catch {
          // ignore cleanup failure
        }
      }

      const conn = await mongoose.connect(env.MONGODB_URI, MONGOOSE_OPTIONS);
      lastDbError = null;

      if (retryTimer) {
        clearTimeout(retryTimer);
        retryTimer = null;
      }

      console.log(
        `[MongoDB] Connected successfully to ${conn.connection.host}/${conn.connection.name}`
      );
    } catch (error: any) {
      lastDbError = error?.message || 'Unknown MongoDB connection error';
      console.error('[MongoDB] Connection error:', error);

      if (env.NODE_ENV === 'production' && !isServerless) {
        process.exit(1);
      }

      // Auto-retry in long-running local dev if initial Atlas handshake fails
      if (!isServerless && !retryTimer) {
        retryTimer = setTimeout(() => {
          retryTimer = null;
          connectDB();
        }, 5000);
      }
    } finally {
      // Always clear in-flight promise so dropped warm containers can reconnect on future requests
      activeConnectPromise = null;
    }
  })();

  await activeConnectPromise;
};

/**
 * Serverless-safe lazy DB connector:
 * Reconnects automatically whenever warm Vercel containers drop idle MongoDB sockets,
 * and performs one quick retry on transient Atlas handshakes.
 */
export const ensureDbConnected = async (): Promise<void> => {
  if (isConnected()) return;

  await connectDB();

  if (!isConnected()) {
    await new Promise((resolve) => setTimeout(resolve, 400));
    await connectDB();
  }
};

mongoose.connection.on('disconnected', () => {
  activeConnectPromise = null;
  console.warn('[MongoDB] Disconnected from database');
});

mongoose.connection.on('error', (err) => {
  activeConnectPromise = null;
  lastDbError = err?.message || 'MongoDB runtime error';
  console.error('[MongoDB] Runtime error:', err);
});
