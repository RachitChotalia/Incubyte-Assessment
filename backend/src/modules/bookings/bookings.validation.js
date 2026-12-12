import { z } from 'zod';
import { ValidationError } from '../../errors/AppError.js';

const MAX_IDEMPOTENCY_KEY_LENGTH = 128;

export const bookEventSchema = {
  params: z.object({
    id: z.string().uuid('Invalid event ID format'),
  }),
  body: z
    .object({
      tickets: z
        .number({ invalid_type_error: 'tickets must be a whole number' })
        .int('tickets must be a whole number')
        .min(1, 'tickets must be at least 1'),
    })
    .strict(),
};

export const cancelBookingSchema = {
  params: z.object({
    id: z.string().uuid('Invalid booking ID format'),
  }),
};

/**
 * Validate and normalize an optional Idempotency-Key request header.
 */
export function extractIdempotencyKey(rawHeader) {
  if (rawHeader === undefined || rawHeader === null) {
    return null;
  }

  if (typeof rawHeader !== 'string') {
    throw new ValidationError('Invalid Idempotency-Key header');
  }

  const trimmed = rawHeader.trim();
  if (trimmed.length === 0) {
    return null;
  }

  if (trimmed.length > MAX_IDEMPOTENCY_KEY_LENGTH) {
    throw new ValidationError(
      `Idempotency-Key must not exceed ${MAX_IDEMPOTENCY_KEY_LENGTH} characters`,
    );
  }

  return trimmed;
}
