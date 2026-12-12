import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { checkDatabaseHealth } from './config/db.js';
import { loadEnv } from './config/env.js';
import { ServiceUnavailableError } from './errors/AppError.js';
import { createCsrfMiddleware } from './middleware/csrf.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { createRateLimiters } from './middleware/rateLimiter.js';
import { createAdminRouter } from './modules/admin/admin.routes.js';
import { createAuthRouter } from './modules/auth/auth.routes.js';
import {
  createBookingsRouter,
  createEventBookingRouter,
} from './modules/bookings/bookings.routes.js';
import { createEventsRouter } from './modules/events/events.routes.js';

/**
 * Construct and configure the Express application without binding a network port.
 */
export function createApp({
  env = loadEnv(),
  checkDbHealth = checkDatabaseHealth,
  usersRepository,
  apiRateLimitMax,
  authRateLimitMax,
  configureRoutes,
} = {}) {
  const app = express();
  const { apiLimiter, authLimiter } = createRateLimiters(env, {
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

  const apiRouter = express.Router();
  apiRouter.use(apiLimiter);

  apiRouter.get('/health', async (_req, res) => {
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

  apiRouter.use(createCsrfMiddleware(env));
  apiRouter.use('/auth', createAuthRouter({ env, authLimiter, usersRepository }));
  apiRouter.use('/admin', createAdminRouter({ env, usersRepository }));
  apiRouter.use('/events', createEventsRouter({ env, usersRepository }));
  apiRouter.use('/events', createEventBookingRouter({ env, usersRepository }));
  apiRouter.use('/bookings', createBookingsRouter({ env, usersRepository }));

  if (typeof configureRoutes === 'function') {
    configureRoutes(apiRouter);
  }

  app.use('/api', apiRouter);
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
