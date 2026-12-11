import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { ValidationError } from '../../src/errors/AppError.js';
import { validate } from '../../src/middleware/validate.js';

describe('validate middleware', () => {
  it('stores validated body, query, and params on req.validated without reassigning read-only req.query', () => {
    const middleware = validate({
      params: z.object({ id: z.string().uuid() }),
      query: z.object({ minPrice: z.coerce.number().min(0) }),
      body: z.object({ tickets: z.number().int().min(1) }).strict(),
    });

    const req = {
      params: { id: '11111111-1111-4111-8111-111111111111' },
      body: { tickets: 2 },
    };
    Object.defineProperty(req, 'query', {
      get() {
        return { minPrice: '25.50' };
      },
      enumerable: true,
    });

    const next = vi.fn();
    middleware(req, {}, next);

    expect(next).toHaveBeenCalledWith();
    expect(req.validated).toEqual({
      params: { id: '11111111-1111-4111-8111-111111111111' },
      query: { minPrice: 25.5 },
      body: { tickets: 2 },
    });
  });

  it('forwards ValidationError when body contains invalid or unknown strict fields', () => {
    const middleware = validate({
      body: z.object({ name: z.string().min(1) }).strict(),
    });

    const req = { body: { name: '', role: 'ADMIN' }, query: {}, params: {} };
    const next = vi.fn();
    middleware(req, {}, next);

    const passedError = next.mock.calls[0][0];
    expect(passedError).toBeInstanceOf(ValidationError);
    expect(passedError.statusCode).toBe(400);
    expect(passedError.code).toBe('VALIDATION_ERROR');
    expect(passedError.details.length).toBeGreaterThanOrEqual(1);
  });
});
