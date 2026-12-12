import { Prisma } from '@prisma/client';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { disconnectPrisma, getPrismaClient } from '../../src/config/db.js';
import { loadEnv } from '../../src/config/env.js';
import { createAdminAgent, registerUserAgent } from '../helpers/authHelper.js';
import { resetTestDatabase } from '../helpers/testDb.js';

describe('Real PostgreSQL Booking & Inventory Concurrency (Chapter 7)', () => {
  const env = loadEnv();
  const prisma = getPrismaClient();
  const app = createApp({ env });

  beforeEach(async () => {
    await resetTestDatabase(prisma);
  });

  afterAll(async () => {
    await disconnectPrisma();
  });

  it('prevents overbooking when 10 users concurrently compete for 5 remaining seats (2 tickets each)', async () => {
    const event = await prisma.event.create({
      data: {
        eventCode: 'RACE-5',
        name: 'Limited Drop',
        venue: 'Intimate Club',
        category: 'concert',
        dateTime: new Date('2027-11-01T20:00:00.000Z'),
        ticketPrice: new Prisma.Decimal('50.00'),
        seatsAvailable: 5,
      },
    });

    const customers = await Promise.all(
      Array.from({ length: 10 }, (_, idx) =>
        registerUserAgent(app, {
          name: `Racer ${idx}`,
          email: `racer${idx}@example.com`,
        }),
      ),
    );

    const results = await Promise.all(
      customers.map(({ agent, csrfToken }) =>
        agent
          .post(`/api/events/${event.id}/book`)
          .set('X-CSRF-Token', csrfToken)
          .send({ tickets: 2 }),
      ),
    );

    const successes = results.filter((r) => r.status === 201);
    const conflicts = results.filter((r) => r.status === 409);

    expect(successes).toHaveLength(2);
    expect(conflicts).toHaveLength(8);
    expect(results).toHaveLength(10);

    const dbEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(dbEvent.seatsAvailable).toBe(1);

    const bookings = await prisma.booking.findMany({ where: { eventId: event.id } });
    expect(bookings).toHaveLength(2);
    expect(bookings.reduce((sum, b) => sum + b.tickets, 0)).toBe(4);
  });

  it('allows exactly 1 winner when 5 users simultaneously book the final 1 seat', async () => {
    const event = await prisma.event.create({
      data: {
        eventCode: 'LAST-1',
        name: 'Final Seat Show',
        venue: 'Arena',
        category: 'sports',
        dateTime: new Date('2027-11-05T20:00:00.000Z'),
        ticketPrice: new Prisma.Decimal('100.00'),
        seatsAvailable: 1,
      },
    });

    const customers = await Promise.all(
      Array.from({ length: 5 }, (_, idx) =>
        registerUserAgent(app, {
          name: `Final ${idx}`,
          email: `final${idx}@example.com`,
        }),
      ),
    );

    const results = await Promise.all(
      customers.map(({ agent, csrfToken }) =>
        agent
          .post(`/api/events/${event.id}/book`)
          .set('X-CSRF-Token', csrfToken)
          .send({ tickets: 1 }),
      ),
    );

    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    expect(results.filter((r) => r.status === 409)).toHaveLength(4);

    const dbEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(dbEvent.seatsAvailable).toBe(0);
  });

  it('handles concurrent duplicate Idempotency-Key retries without double-deducting seats', async () => {
    const event = await prisma.event.create({
      data: {
        eventCode: 'IDEM-RACE',
        name: 'Retry Concert',
        venue: 'Hall',
        category: 'concert',
        dateTime: new Date('2027-11-10T20:00:00.000Z'),
        ticketPrice: new Prisma.Decimal('35.00'),
        seatsAvailable: 10,
      },
    });

    const { agent, csrfToken } = await registerUserAgent(app, {
      email: 'retry-racer@example.com',
    });

    const responses = await Promise.all(
      Array.from({ length: 3 }, () =>
        agent
          .post(`/api/events/${event.id}/book`)
          .set('X-CSRF-Token', csrfToken)
          .set('Idempotency-Key', 'same-retry-key')
          .send({ tickets: 2 }),
      ),
    );

    const bookingIds = new Set(responses.map((r) => r.body.booking?.id));
    expect(responses.every((r) => r.status === 201 || r.status === 200)).toBe(true);
    expect(bookingIds.size).toBe(1);

    const dbEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(dbEvent.seatsAvailable).toBe(8);

    const bookings = await prisma.booking.findMany({ where: { eventId: event.id } });
    expect(bookings).toHaveLength(1);
  });

  it('maintains exact seat count when a user books concurrently with an admin add-seats operation', async () => {
    const event = await prisma.event.create({
      data: {
        eventCode: 'MIX-RACE',
        name: 'Mixed Ops Event',
        venue: 'Forum',
        category: 'conference',
        dateTime: new Date('2027-11-15T10:00:00.000Z'),
        ticketPrice: new Prisma.Decimal('80.00'),
        seatsAvailable: 5,
      },
    });

    const { agent: customerAgent, csrfToken: custCsrf } = await registerUserAgent(app, {
      email: 'mix-cust@example.com',
    });
    const { agent: adminAgent, csrfToken: adminCsrf } = await createAdminAgent(app, prisma, {
      email: 'mix-admin@example.com',
    });

    const [bookRes, addRes] = await Promise.all([
      customerAgent
        .post(`/api/events/${event.id}/book`)
        .set('X-CSRF-Token', custCsrf)
        .send({ tickets: 3 }),
      adminAgent
        .post(`/api/events/${event.id}/add-seats`)
        .set('X-CSRF-Token', adminCsrf)
        .send({ seats: 10 }),
    ]);

    expect(bookRes.status).toBe(201);
    expect(addRes.status).toBe(200);

    const dbEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(dbEvent.seatsAvailable).toBe(12);
  });

  it('prevents double-refund when 5 concurrent cancel requests hit the same confirmed booking', async () => {
    const event = await prisma.event.create({
      data: {
        eventCode: 'CANC-RACE',
        name: 'Cancel Race Event',
        venue: 'Studio',
        category: 'theatre',
        dateTime: new Date('2027-11-20T19:00:00.000Z'),
        ticketPrice: new Prisma.Decimal('40.00'),
        seatsAvailable: 10,
      },
    });

    const { agent, csrfToken } = await registerUserAgent(app, {
      email: 'cancel-racer@example.com',
    });

    const bookRes = await agent
      .post(`/api/events/${event.id}/book`)
      .set('X-CSRF-Token', csrfToken)
      .send({ tickets: 4 });
    expect(bookRes.status).toBe(201);
    const bookingId = bookRes.body.booking.id;

    const cancelResults = await Promise.all(
      Array.from({ length: 5 }, () =>
        agent
          .post(`/api/bookings/${bookingId}/cancel`)
          .set('X-CSRF-Token', csrfToken),
      ),
    );

    expect(cancelResults.filter((r) => r.status === 200)).toHaveLength(1);
    expect(cancelResults.filter((r) => r.status === 409)).toHaveLength(4);

    const dbEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(dbEvent.seatsAvailable).toBe(10);
  });
});
