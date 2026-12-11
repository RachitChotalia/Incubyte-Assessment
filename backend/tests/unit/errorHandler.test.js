import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from '../../src/errors/AppError.js';
import { errorHandler } from '../../src/middleware/errorHandler.js';

function createMockRes() {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
  return res;
}

describe('errorHandler middleware', () => {
  it('maps AppError subclasses to uniform JSON responses', () => {
    const cases = [
      [new BadRequestError('Bad input'), 400, 'BAD_REQUEST'],
      [new ValidationError('Invalid fields', [{ field: 'email', message: 'Required' }]), 400, 'VALIDATION_ERROR'],
      [new UnauthorizedError('Auth required'), 401, 'UNAUTHORIZED'],
      [new ForbiddenError('Admin only'), 403, 'FORBIDDEN'],
      [new NotFoundError('Event not found'), 404, 'NOT_FOUND'],
      [new ConflictError('Duplicate event code'), 409, 'CONFLICT'],
    ];

    for (const [err, expectedStatus, expectedCode] of cases) {
      const res = createMockRes();
      errorHandler(err, {}, res, vi.fn());

      expect(res.statusCode).toBe(expectedStatus);
      expect(res.body.error.code).toBe(expectedCode);
      expect(res.body.error.message).toBe(err.message);
      if (err.details) {
        expect(res.body.error.details).toEqual(err.details);
      }
    }
  });

  it('maps ZodError to 400 VALIDATION_ERROR with field details', () => {
    const schema = z.object({ tickets: z.number().int().min(1) });
    const parsed = schema.safeParse({ tickets: 0 });
    const res = createMockRes();

    errorHandler(parsed.error, {}, res, vi.fn());

    expect(res.statusCode).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details).toEqual([
      { field: 'tickets', message: expect.any(String) },
    ]);
  });

  it('maps Prisma P2002, P2025, P2003, and P2023 errors cleanly', () => {
    const resUnique = createMockRes();
    errorHandler({ code: 'P2002', meta: { target: ['event_code'] } }, {}, resUnique, vi.fn());
    expect(resUnique.statusCode).toBe(409);
    expect(resUnique.body.error.code).toBe('CONFLICT');

    const resNotFound = createMockRes();
    errorHandler({ code: 'P2025' }, {}, resNotFound, vi.fn());
    expect(resNotFound.statusCode).toBe(404);
    expect(resNotFound.body.error.code).toBe('NOT_FOUND');

    const resFk = createMockRes();
    errorHandler({ code: 'P2003' }, {}, resFk, vi.fn());
    expect(resFk.statusCode).toBe(409);
    expect(resFk.body.error.code).toBe('CONFLICT');

    const resBadId = createMockRes();
    errorHandler({ code: 'P2023' }, {}, resBadId, vi.fn());
    expect(resBadId.statusCode).toBe(400);
    expect(resBadId.body.error.code).toBe('BAD_REQUEST');
  });

  it('returns 500 INTERNAL_ERROR for unexpected errors without leaking stack traces or messages', () => {
    const res = createMockRes();
    const secretBug = new Error('SELECT * FROM users WHERE password_hash = ...');

    errorHandler(secretBug, {}, res, vi.fn());

    expect(res.statusCode).toBe(500);
    expect(res.body).toEqual({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Internal server error',
      },
    });
    expect(JSON.stringify(res.body)).not.toContain('password_hash');
    expect(JSON.stringify(res.body)).not.toContain('stack');
  });

  it('maps payload too large errors to 413 PAYLOAD_TOO_LARGE', () => {
    const res = createMockRes();
    const payloadErr = Object.assign(new Error('request entity too large'), {
      status: 413,
      type: 'entity.too.large',
    });

    errorHandler(payloadErr, {}, res, vi.fn());

    expect(res.statusCode).toBe(413);
    expect(res.body).toEqual({
      error: {
        code: 'PAYLOAD_TOO_LARGE',
        message: 'Request payload exceeds size limit',
      },
    });
  });
});
