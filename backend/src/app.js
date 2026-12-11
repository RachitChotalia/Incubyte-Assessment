import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { checkDatabaseHealth } from './config/db.js';
import { loadEnv } from './config/env.js';
import { ServiceUnavailableError } from './errors/AppError.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { createRateLimiters } from './middleware/rateLimiter.js';

/**
 * Construct and configure the Express application without binding a network port.
 */
export function createApp({
  env = loadEnv(),
  checkDbHealth = checkDatabaseHealth,
  apiRateLimitMax,
  authRateLimitMax,
} = {}) {
  const app = express();
  const { apiLimiter } = createRateLimiters(env, {
    apiRateLimitMax,
    authRateLimitMax,
  });

  app.use(helmet());
  app.use(
    cors({
      origin(requestOrigin, callback) {
        if (!requestOrigin || requestOrigin === env.CORS_ORIGIN) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  app.use('/api', apiLimiter);

  app.get('/api/health', async (_req, res) => {
    try {
      await checkDbHealth();
      return res.status(200).json({
        status: 'ok',
        database: 'connected',
      });
    } catch {
      throw new ServiceUnavailableError('Database unavailable');
    }
  });

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
