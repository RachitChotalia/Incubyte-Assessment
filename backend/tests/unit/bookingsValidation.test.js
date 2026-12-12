import { describe, expect, it } from 'vitest';
import {
  bookEventSchema,
  cancelBookingSchema,
  extractIdempotencyKey,
} from '../../src/modules/bookings/bookings.validation.js';

describe('Bookings Zod validation schemas', () => {
  const validId = '11111111-1111-4111-8111-111111111111';

  it('accepts valid UUID event id and whole positive integer tickets', () => {
    expect(bookEventSchema.params.parse({ id: validId })).toEqual({ id: validId });
    expect(bookEventSchema.body.parse({ tickets: 2 })).toEqual({ tickets: 2 });
  });

  it('rejects zero, negative, float, string, missing, or extra-field ticket payloads', () => {
    expect(() => bookEventSchema.params.parse({ id: 'not-a-uuid' })).toThrow();

    for (const badBody of [
      { tickets: 0 },
      { tickets: -2 },
      { tickets: 1.5 },
      { tickets: '2' },
      {},
      { tickets: 2, unitPrice: 0 },
    ]) {
      expect(() => bookEventSchema.body.parse(badBody)).toThrow();
    }
  });

  it('validates and normalizes optional Idempotency-Key headers', () => {
    expect(extractIdempotencyKey(undefined)).toBeNull();
    expect(extractIdempotencyKey('   ')).toBeNull();
    expect(extractIdempotencyKey('  key-123  ')).toBe('key-123');
    expect(() => extractIdempotencyKey('x'.repeat(129))).toThrow();
  });

  it('validates cancelBookingSchema UUID params', () => {
    expect(cancelBookingSchema.params.parse({ id: validId })).toEqual({ id: validId });
    expect(() => cancelBookingSchema.params.parse({ id: 'invalid-uuid' })).toThrow();
  });
});
