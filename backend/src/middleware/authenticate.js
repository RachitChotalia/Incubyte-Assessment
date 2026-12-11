import jwt from 'jsonwebtoken';
import { UnauthorizedError } from '../errors/AppError.js';
import { createUsersRepository } from '../modules/users/users.repository.js';

/**
 * Verify HTTP-only JWT cookie (`access_token`), enforce HS256, and check DB tokenVersion.
 */
export function createAuthenticateMiddleware({
  env,
  usersRepository = createUsersRepository(),
} = {}) {
  return async (req, _res, next) => {
    const token = req.cookies?.access_token;
    if (typeof token !== 'string' || token.length === 0) {
      return next(new UnauthorizedError('Authentication required'));
    }

    let payload;
    try {
      payload = jwt.verify(token, env.JWT_SECRET, {
        algorithms: ['HS256'],
      });
    } catch {
      return next(new UnauthorizedError('Invalid or expired authentication token'));
    }

    if (
      !payload ||
      typeof payload.sub !== 'string' ||
      typeof payload.tokenVersion !== 'number'
    ) {
      return next(new UnauthorizedError('Invalid authentication token payload'));
    }

    const user = await usersRepository.findAuthById(payload.sub);
    if (!user || user.tokenVersion !== payload.tokenVersion) {
      return next(new UnauthorizedError('Invalid or expired session'));
    }

    req.user = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt,
    };

    return next();
  };
}

export const authenticate = createAuthenticateMiddleware;
