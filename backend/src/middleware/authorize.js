import { ForbiddenError, UnauthorizedError } from '../errors/AppError.js';

/**
 * Enforce that req.user holds one of the permitted roles.
 */
export function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new UnauthorizedError('Authentication required'));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(new ForbiddenError('Insufficient permissions'));
    }

    return next();
  };
}

/**
 * Enforce that the authenticated user owns the target resource.
 */
export function requireOwnership(getOwnerId) {
  return async (req, _res, next) => {
    if (!req.user) {
      return next(new UnauthorizedError('Authentication required'));
    }

    const ownerId = await getOwnerId(req);
    if (!ownerId || ownerId !== req.user.id) {
      return next(new ForbiddenError('You do not have permission to access this resource'));
    }

    return next();
  };
}
