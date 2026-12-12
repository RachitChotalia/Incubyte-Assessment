import jwt from 'jsonwebtoken';
import { UnauthorizedError } from '../errors/AppError.js';
import { createUsersRepository } from '../modules/users/users.repository.js';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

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
      !UUID_REGEX.test(payload.sub) ||
      !Number.isInteger(payload.tokenVersion) ||
      payload.tokenVersion < 1
    ) {
      return next(new UnauthorizedError('Invalid authentication token payload'));
    }

    const user = await usersRepository.findAuthById(payload.sub);
    if (
      !user ||
      user.tokenVersion !== payload.tokenVersion ||
      (user.role === 'ADMIN' && user.adminStatus && user.adminStatus !== 'APPROVED')
    ) {
      return next(new UnauthorizedError('Invalid or expired session'));
    }

    req.user = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      ...(user.role === 'ADMIN' || user.role === 'MASTER_ADMIN'
        ? { adminStatus: user.adminStatus ?? 'APPROVED' }
        : {}),
      createdAt: user.createdAt,
    };

    return next();
  };
}

export const authenticate = createAuthenticateMiddleware;
