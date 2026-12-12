import { Prisma } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { disconnectPrisma, getPrismaClient } from '../../src/config/db.js';
import { loadEnv } from '../../src/config/env.js';
import { createAdminAgent, fetchCsrf, registerUserAgent } from '../helpers/authHelper.js';
import { resetTestDatabase } from '../helpers/testDb.js';

describe('Ticket Booking APIs (Chapter 7)', () => {
  const env = loadEnv();
  const prisma = getPrismaClient();
  const app = createApp({ env });

  beforeEach(async () => {
    await resetTestDatabase(prisma);
  });

  afterAll(async () => {
    await disconnectPrisma();
  });

  async function createSampleEvent(overrides = {}) {
    return prisma.event.create({
      data: {
        eventCode: 'BOOK-01',
        name: 'Symphony Gala',
        venue: 'Grand Hall',
        category: 'concert',
        dateTime: new Date('2027-10-15T19:00:00.000Z'),
        ticketPrice: new Prisma.Decimal('19.99'),
        seatsAvailable: 10,
        ...overrides,
      },
    });
  }

  it('requires authentication (401) and valid CSRF token (403) on POST /api/events/:id/book', async () => {
    const event = await createSampleEvent();

    const unauthAgent = request.agent(app);
    const csrf = await fetchCsrf(unauthAgent);
    expect(
      (
        await unauthAgent
          .post(`/api/events/${event.id}/book`)
          .set('X-CSRF-Token', csrf)
          .send({ tickets: 1 })
      ).status,
    ).toBe(401);

    const { agent: customerAgent } = await registerUserAgent(app);
    expect(
      (await customerAgent.post(`/api/events/${event.id}/book`).send({ tickets: 1 })).status,
    ).toBe(403);
  });

  it('books tickets atomically, computes exact Decimal totalPrice, decrements seats, and preserves historical price on later event updates', async () => {
    const event = await createSampleEvent({
      ticketPrice: new Prisma.Decimal('19.99'),
      seatsAvailable: 10,
    });
    const { agent: customerAgent, user, csrfToken } = await registerUserAgent(app);
    const { agent: adminAgent, csrfToken: adminCsrf } = await createAdminAgent(app, prisma);

    const res = await customerAgent
      .post(`/api/events/${event.id}/book`)
      .set('X-CSRF-Token', csrfToken)
      .send({ tickets: 3 });

    expect(res.status).toBe(201);
    expect(res.body.booking).toMatchObject({
      userId: user.id,
      eventId: event.id,
      tickets: 3,
      unitPrice: '19.99',
      totalPrice: '59.97',
      status: 'CONFIRMED',
      cancelledAt: null,
    });
    expect(res.body.booking.bookedAt).toBeTruthy();
    expect(res.body.booking.event.seatsAvailable).toBe(7);

    const updatedEvent = await prisma.event.findUnique({ where: { id: event.id } });
    expect(updatedEvent.seatsAvailable).toBe(7);

    // Admin increases ticket price later — existing booking must keep 19.99 / 59.97
    const priceUpdate = await adminAgent
      .put(`/api/events/${event.id}`)
      .set('X-CSRF-Token', adminCsrf)
      .send({ ticketPrice: 99.0 });
    expect(priceUpdate.status).toBe(200);

    const storedBooking = await prisma.booking.findUnique({
      where: { id: res.body.booking.id },
    });
    expect(storedBooking.unitPrice.toString()).toBe('19.99');
    expect(storedBooking.totalPrice.toString()).toBe('59.97');
  });

  it('rejects invalid ticket counts, overbooking, sold-out events, past events, and soft-deleted/missing events without altering seatsAvailable', async () => {
    const activeEvent = await createSampleEvent({ eventCode: 'ACT-01', seatsAvailable: 5 });
    const soldOutEvent = await createSampleEvent({ eventCode: 'SOLD-01', seatsAvailable: 0 });
    const pastEvent = await createSampleEvent({
      eventCode: 'PAST-01',
      dateTime: new Date('2024-01-01T10:00:00.000Z'),
      seatsAvailable: 20,
    });
    const deletedEvent = await createSampleEvent({
      eventCode: 'DEL-01',
      seatsAvailable: 20,
      deletedAt: new Date(),
    });

    const { agent: customerAgent, csrfToken } = await registerUserAgent(app);

    // Invalid ticket counts -> 400
    for (const badBody of [{ tickets: 0 }, { tickets: -1 }, { tickets: 2.5 }, { tickets: '2' }]) {
      const res = await customerAgent
        .post(`/api/events/${activeEvent.id}/book`)
        .set('X-CSRF-Token', csrfToken)
        .send(badBody);
      expect(res.status).toBe(400);
    }

    // Overbooking -> 409
    const overbookRes = await customerAgent
      .post(`/api/events/${activeEvent.id}/book`)
      .set('X-CSRF-Token', csrfToken)
      .send({ tickets: 6 });
    expect(overbookRes.status).toBe(409);
    expect(overbookRes.body.error.code).toBe('CONFLICT');

    // Sold-out -> 409
    const soldOutRes = await customerAgent
      .post(`/api/events/${soldOutEvent.id}/book`)
      .set('X-CSRF-Token', csrfToken)
      .send({ tickets: 1 });
    expect(soldOutRes.status).toBe(409);

    // Past event -> 400
    const pastRes = await customerAgent
      .post(`/api/events/${pastEvent.id}/book`)
      .set('X-CSRF-Token', csrfToken)
      .send({ tickets: 1 });
    expect(pastRes.status).toBe(400);

    // Soft-deleted and missing events -> 404; malformed UUID -> 400
    expect(
      (
        await customerAgent
          .post(`/api/events/${deletedEvent.id}/book`)
          .set('X-CSRF-Token', csrfToken)
          .send({ tickets: 1 })
      ).status,
    ).toBe(404);
    expect(
      (
        await customerAgent
          .post('/api/events/11111111-1111-4111-8111-111111111111/book')
          .set('X-CSRF-Token', csrfToken)
          .send({ tickets: 1 })
      ).status,
    ).toBe(404);
    expect(
      (
        await customerAgent
          .post('/api/events/not-a-uuid/book')
          .set('X-CSRF-Token', csrfToken)
          .send({ tickets: 1 })
      ).status,
    ).toBe(400);

    // Verify seatsAvailable stayed untouched on all events
    expect((await prisma.event.findUnique({ where: { id: activeEvent.id } })).seatsAvailable).toBe(5);
    expect((await prisma.event.findUnique({ where: { id: soldOutEvent.id } })).seatsAvailable).toBe(0);
    expect((await prisma.event.findUnique({ where: { id: pastEvent.id } })).seatsAvailable).toBe(20);
  });

  it('deduplicates sequential retries via Idempotency-Key and rejects conflicting Idempotency-Key reuse', async () => {
    const eventA = await createSampleEvent({ eventCode: 'IDEM-A', seatsAvailable: 10 });
    const eventB = await createSampleEvent({ eventCode: 'IDEM-B', seatsAvailable: 10 });
    const { agent: customerAgent, csrfToken } = await registerUserAgent(app);

    const first = await customerAgent
      .post(`/api/events/${eventA.id}/book`)
      .set('X-CSRF-Token', csrfToken)
      .set('Idempotency-Key', 'order-key-1')
      .send({ tickets: 2 });
    expect(first.status).toBe(201);

    const replay = await customerAgent
      .post(`/api/events/${eventA.id}/book`)
      .set('X-CSRF-Token', csrfToken)
      .set('Idempotency-Key', 'order-key-1')
      .send({ tickets: 2 });
    expect(replay.status).toBe(200);
    expect(replay.body.booking.id).toBe(first.body.booking.id);

    // Seats only deducted once
    expect((await prisma.event.findUnique({ where: { id: eventA.id } })).seatsAvailable).toBe(8);

    // Same key with different ticket count or event must fail with 409
    const diffTickets = await customerAgent
      .post(`/api/events/${eventA.id}/book`)
      .set('X-CSRF-Token', csrfToken)
      .set('Idempotency-Key', 'order-key-1')
      .send({ tickets: 3 });
    expect(diffTickets.status).toBe(409);

    const diffEvent = await customerAgent
      .post(`/api/events/${eventB.id}/book`)
      .set('X-CSRF-Token', csrfToken)
      .set('Idempotency-Key', 'order-key-1')
      .send({ tickets: 2 });
    expect(diffEvent.status).toBe(409);

    // Overlong Idempotency-Key header -> 400 VALIDATION_ERROR
    const tooLongKey = await customerAgent
      .post(`/api/events/${eventA.id}/book`)
      .set('X-CSRF-Token', csrfToken)
      .set('Idempotency-Key', 'k'.repeat(129))
      .send({ tickets: 1 });
    expect(tooLongKey.status).toBe(400);

    // Failed booking with Idempotency-Key must not block retry once Admin adds seats
    const { agent: adminAgent, csrfToken: adminCsrf } = await createAdminAgent(app, prisma);
    const scarceEvent = await createSampleEvent({ eventCode: 'SCARCE-1', seatsAvailable: 1 });

    const failedAttempt = await customerAgent
      .post(`/api/events/${scarceEvent.id}/book`)
      .set('X-CSRF-Token', csrfToken)
      .set('Idempotency-Key', 'scarce-retry-key')
      .send({ tickets: 3 });
    expect(failedAttempt.status).toBe(409);

    await adminAgent
      .post(`/api/events/${scarceEvent.id}/add-seats`)
      .set('X-CSRF-Token', adminCsrf)
      .send({ seats: 4 });

    const retryAfterAddSeats = await customerAgent
      .post(`/api/events/${scarceEvent.id}/book`)
      .set('X-CSRF-Token', csrfToken)
      .set('Idempotency-Key', 'scarce-retry-key')
      .send({ tickets: 3 });
    expect(retryAfterAddSeats.status).toBe(201);
    expect(retryAfterAddSeats.body.booking.event.seatsAvailable).toBe(2);
  });
});
