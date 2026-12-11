import { ZodError } from 'zod';
import { AppError, NotFoundError } from '../errors/AppError.js';
import { formatZodIssues } from './validate.js';

function sendErrorResponse(res, statusCode, code, message, details) {
  const payload = {
    error: {
      code,
      message,
      ...(details !== undefined ? { details } : {}),
    },
  };
  return res.status(statusCode).json(payload);
}

function mapPrismaError(err) {
  switch (err?.code) {
    case 'P2002':
      return { statusCode: 409, code: 'CONFLICT', message: 'Resource already exists' };
    case 'P2025':
      return { statusCode: 404, code: 'NOT_FOUND', message: 'Resource not found' };
    case 'P2003':
      return {
        statusCode: 409,
        code: 'CONFLICT',
        message: 'Operation conflicts with related records',
      };
    case 'P2023':
      return { statusCode: 400, code: 'BAD_REQUEST', message: 'Invalid identifier format' };
    default:
      return null;
  }
}

export function notFoundHandler(req, _res, next) {
  next(new NotFoundError(`Route ${req.method} ${req.originalUrl} not found`));
}

export function errorHandler(err, _req, res, _next) {
  if (err instanceof AppError) {
    return sendErrorResponse(res, err.statusCode, err.code, err.message, err.details);
  }

  if (err instanceof ZodError) {
    return sendErrorResponse(
      res,
      400,
      'VALIDATION_ERROR',
      'Request validation failed',
      formatZodIssues(err.issues),
    );
  }

  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return sendErrorResponse(res, 400, 'INVALID_JSON', 'Malformed JSON request body');
  }

  if (err?.type === 'entity.too.large' || err?.status === 413) {
    return sendErrorResponse(res, 413, 'PAYLOAD_TOO_LARGE', 'Request payload exceeds size limit');
  }

  if (err?.name === 'JsonWebTokenError' || err?.name === 'TokenExpiredError') {
    return sendErrorResponse(res, 401, 'UNAUTHORIZED', 'Invalid or expired authentication token');
  }

  const prismaMapped = mapPrismaError(err);
  if (prismaMapped) {
    return sendErrorResponse(
      res,
      prismaMapped.statusCode,
      prismaMapped.code,
      prismaMapped.message,
    );
  }

  if (process.env.NODE_ENV !== 'test') {
    console.error('Unhandled error:', err);
  }

  return sendErrorResponse(res, 500, 'INTERNAL_ERROR', 'Internal server error');
}
