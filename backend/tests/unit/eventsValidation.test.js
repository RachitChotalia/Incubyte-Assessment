import { describe, expect, it } from 'vitest';
import {
  addSeatsSchema,
  createEventSchema,
  eventIdParamSchema,
  updateEventSchema,
} from '../../src/modules/events/events.validation.js';

describe('Events Zod validation schemas', () => {
  const validEventBody = {
    eventCode: '  EVT-2027-01 ',
    name: 'Summer Jazz Festival',
    venue: 'Symphony Hall',
    category: 'concert',
    dateTime: '2027-08-20T19:00:00.000Z',
    ticketPrice: 79.99,
    seatsAvailable: 150,
  };

  it('validates createEventSchema, trims strings, and rejects extra/unknown fields', () => {
    const parsed = createEventSchema.body.parse(validEventBody);
    expect(parsed.eventCode).toBe('EVT-2027-01');
    expect(parsed.dateTime).toBeInstanceOf(Date);
    expect(parsed.ticketPrice.toString()).toBe('79.99');

    expect(() =>
      createEventSchema.body.parse({ ...validEventBody, id: 'injected-id' }),
    ).toThrow();
  });

  it('rejects negative prices, >2 decimal prices, NaN/Infinity, negative/float seats, and invalid datetimes', () => {
    expect(() =>
      createEventSchema.body.parse({ ...validEventBody, ticketPrice: -1 }),
    ).toThrow();
    expect(() =>
      createEventSchema.body.parse({ ...validEventBody, ticketPrice: Number.POSITIVE_INFINITY }),
    ).toThrow();
    expect(() =>
      createEventSchema.body.parse({ ...validEventBody, ticketPrice: 12.345 }),
    ).toThrow();
    expect(() =>
      createEventSchema.body.parse({ ...validEventBody, seatsAvailable: -1 }),
    ).toThrow();
    expect(() =>
      createEventSchema.body.parse({ ...validEventBody, seatsAvailable: 10.5 }),
    ).toThrow();
    expect(() =>
      createEventSchema.body.parse({ ...validEventBody, dateTime: 'not-a-date' }),
    ).toThrow();

    const freeEvent = createEventSchema.body.parse({
      ...validEventBody,
      ticketPrice: 0,
      seatsAvailable: 0,
    });
    expect(freeEvent.ticketPrice.toString()).toBe('0');
    expect(freeEvent.seatsAvailable).toBe(0);
  });

  it('validates updateEventSchema partial updates and rejects empty payloads', () => {
    const partial = updateEventSchema.body.parse({ venue: 'New Arena', ticketPrice: '99.50' });
    expect(partial.venue).toBe('New Arena');
    expect(partial.ticketPrice.toString()).toBe('99.5');

    expect(() => updateEventSchema.body.parse({})).toThrow();
  });

  it('validates addSeatsSchema whole positive integers and UUID params', () => {
    expect(addSeatsSchema.body.parse({ seats: 50 })).toEqual({ seats: 50 });

    for (const bad of [{ seats: 0 }, { seats: -10 }, { seats: 2.5 }, { seats: '50' }, {}]) {
      expect(() => addSeatsSchema.body.parse(bad)).toThrow();
    }

    expect(
      eventIdParamSchema.params.parse({ id: '11111111-1111-4111-8111-111111111111' }),
    ).toEqual({ id: '11111111-1111-4111-8111-111111111111' });

    expect(() => eventIdParamSchema.params.parse({ id: 'bad-uuid' })).toThrow();
  });
});
