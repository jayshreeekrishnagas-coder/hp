import { createApp } from './app';
import { connectDB } from './config/db';
import { env } from './config/env';

const app = createApp();

const startServer = async () => {
  try {
    await connectDB();

    app.listen(env.PORT, () => {
      console.log(
        `[Server] Shree Krishna Gas Agency API running on port ${env.PORT} in ${env.NODE_ENV} mode`
      );
    });
  } catch (error) {
    console.error('[Server] Startup error:', error);
    process.exit(1);
  }
};

if (process.env.NODE_ENV !== 'test' && !process.env.VERCEL) {
  startServer();
}

export default app;
