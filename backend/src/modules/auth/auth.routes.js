import express from 'express';
import { createAuthenticateMiddleware } from '../../middleware/authenticate.js';
import { validate } from '../../middleware/validate.js';
import { createUsersRepository } from '../users/users.repository.js';
import { createAuthController } from './auth.controller.js';
import { createAuthService } from './auth.service.js';
import { loginSchema, registerSchema } from './auth.validation.js';

export function createAuthRouter({
  env,
  authLimiter,
  usersRepository = createUsersRepository(),
} = {}) {
  const router = express.Router();
  const authService = createAuthService({ env, usersRepository });
  const controller = createAuthController({ env, authService });
  const authenticate = createAuthenticateMiddleware({ env, usersRepository });

  router.get('/csrf', controller.getCsrf);
  router.post('/register', authLimiter, validate(registerSchema), controller.register);
  router.post('/login', authLimiter, validate(loginSchema), controller.login);
  router.get('/me', authenticate, controller.me);
  router.post('/logout', authenticate, controller.logout);

  return router;
}
