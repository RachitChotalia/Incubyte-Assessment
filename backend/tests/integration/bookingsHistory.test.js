import { Prisma } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { disconnectPrisma, getPrismaClient } from '../../src/config/db.js';
import { loadEnv } from '../../src/config/env.js';
import { createAdminAgent, fetchCsrf, registerUserAgent } from '../helpers/authHelper.js';
import { resetTestDatabase } from '../helpers/testDb.js';

describe('Booking History & Cancellation APIs (Chapter 8)', () => {
  const env = loadEnv();
  const prisma = getPrismaClient();
  const app = createApp({ env });

  beforeEach(async () => {
    await resetTestDatabase(prisma);
  });

  afterAll(async () => {
    await disconnectPrisma();
  });

  async function createEvent(overrides = {}) {
    return prisma.event.create({
      data: {
        eventCode: `HIST-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
        name: 'Evening Show',
        venue: 'City Hall',
        category: 'theatre',
        dateTime: new Date('2027-12-10T19:00:00.000Z'),
        ticketPrice: new Prisma.Decimal('19.99'),
        seatsAvailable: 20,
        ...overrides,
      },
    });
  }

  it('requires authentication (401) for /api/bookings/me and /api/bookings/:id/cancel and CSRF (403) on cancel', async () => {
    expect((await request(app).get('/api/bookings/me')).status).toBe(401);

    const unauthAgent = request.agent(app);
    const csrf = await fetchCsrf(unauthAgent);
    expect(
      (
        await unauthAgent
          .post('/api/bookings/11111111-1111-4111-8111-111111111111/cancel')
          .set('X-CSRF-Token', csrf)
      ).status,
    ).toBe(401);

    const { agent: customerAgent } = await registerUserAgent(app);
    expect(
      (
        await customerAgent.post(
          '/api/bookings/11111111-1111-4111-8111-111111111111/cancel',
        )
      ).status,
    ).toBe(403);
  });

  it('returns only the logged-in user bookings newest-first and preserves history after event soft-delete', async () => {
    const event1 = await createEvent({
      eventCode: 'MY-01',
      name: 'First Event',
      ticketPrice: new Prisma.Decimal('19.99'),
    });
    const event2 = await createEvent({
      eventCode: 'MY-02',
      name: 'Second Event',
      ticketPrice: new Prisma.Decimal('29.50'),
    });

    const { agent: user1Agent, csrfToken: csrf1 } = await registerUserAgent(app, {
      email: 'u1@example.com',
    });
    const { agent: user2Agent, csrfToken: csrf2 } = await registerUserAgent(app, {
      email: 'u2@example.com',
    });
    const { agent: adminAgent, csrfToken: adminCsrf } = await createAdminAgent(app, prisma);

    const b1 = await user1Agent
      .post(`/api/events/${event1.id}/book`)
      .set('X-CSRF-Token', csrf1)
      .send({ tickets: 7 });
    expect(b1.status).toBe(201);
    expect(b1.body.booking.totalPrice).toBe('139.93');

    const b2 = await user1Agent
      .post(`/api/events/${event2.id}/book`)
      .set('X-CSRF-Token', csrf1)
      .send({ tickets: 2 });
    expect(b2.status).toBe(201);

    // User 2 books event 1 too
    await user2Agent
      .post(`/api/events/${event1.id}/book`)
      .set('X-CSRF-Token', csrf2)
      .send({ tickets: 1 });

    // Admin soft-deletes event1
    const delRes = await adminAgent
      .delete(`/api/events/${event1.id}`)
      .set('X-CSRF-Token', adminCsrf);
    expect(delRes.status).toBe(200);

    const myRes = await user1Agent.get('/api/bookings/me');
    expect(myRes.status).toBe(200);
    expect(myRes.body.bookings).toHaveLength(2);
    expect(myRes.body.bookings[0].id).toBe(b2.body.booking.id);
    expect(myRes.body.bookings[1].id).toBe(b1.body.booking.id);

    const deletedEventBooking = myRes.body.bookings[1];
    expect(deletedEventBooking.totalPrice).toBe('139.93');
    expect(deletedEventBooking.event.eventCode).toBe('MY-01');
    expect(deletedEventBooking.event.isDeleted).toBe(true);
  });

  it('cancels a booking for its owner before event starts, restores seats, and blocks double cancellation', async () => {
    const event = await createEvent({ eventCode: 'CANC-01', seatsAvailable: 20 });
    const { agent: ownerAgent, csrfToken } = await registerUserAgent(app, {
      email: 'owner@example.com',
    });

    const bookRes = await ownerAgent
      .post(`/api/events/${event.id}/book`)
      .set('X-CSRF-Token', csrfToken)
      .send({ tickets: 4 });
    expect(bookRes.status).toBe(201);
    const bookingId = bookRes.body.booking.id;

    expect((await prisma.event.findUnique({ where: { id: event.id } })).seatsAvailable).toBe(16);

    const cancelRes = await ownerAgent
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('X-CSRF-Token', csrfToken);
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.booking.status).toBe('CANCELLED');
    expect(cancelRes.body.booking.cancelledAt).toBeTruthy();
    expect(cancelRes.body.booking.event.seatsAvailable).toBe(20);

    // Double cancellation must be rejected with 409 and NOT restore seats again
    const doubleCancel = await ownerAgent
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('X-CSRF-Token', csrfToken);
    expect(doubleCancel.status).toBe(409);
    expect(doubleCancel.body.error.code).toBe('CONFLICT');

    expect((await prisma.event.findUnique({ where: { id: event.id } })).seatsAvailable).toBe(20);
  });

  it('blocks non-owners (including admins) and past-event cancellations without altering status or seats', async () => {
    const upcomingEvent = await createEvent({ eventCode: 'OWN-01', seatsAvailable: 10 });
    const { agent: ownerAgent, user: ownerUser, csrfToken: ownerCsrf } = await registerUserAgent(
      app,
      { email: 'real-owner@example.com' },
    );
    const { agent: otherAgent, csrfToken: otherCsrf } = await registerUserAgent(app, {
      email: 'intruder@example.com',
    });
    const { agent: adminAgent, csrfToken: adminCsrf } = await createAdminAgent(app, prisma);

    const bookRes = await ownerAgent
      .post(`/api/events/${upcomingEvent.id}/book`)
      .set('X-CSRF-Token', ownerCsrf)
      .send({ tickets: 3 });
    const bookingId = bookRes.body.booking.id;

    // Another customer -> 403
    expect(
      (
        await otherAgent
          .post(`/api/bookings/${bookingId}/cancel`)
          .set('X-CSRF-Token', otherCsrf)
      ).status,
    ).toBe(403);

    // Admin who did not make the booking -> 403
    expect(
      (
        await adminAgent
          .post(`/api/bookings/${bookingId}/cancel`)
          .set('X-CSRF-Token', adminCsrf)
      ).status,
    ).toBe(403);

    // Missing UUID -> 404; malformed UUID -> 400
    expect(
      (
        await ownerAgent
          .post('/api/bookings/11111111-1111-4111-8111-111111111111/cancel')
          .set('X-CSRF-Token', ownerCsrf)
      ).status,
    ).toBe(404);
    expect(
      (
        await ownerAgent
          .post('/api/bookings/not-a-uuid/cancel')
          .set('X-CSRF-Token', ownerCsrf)
      ).status,
    ).toBe(400);

    // Past event booking cannot be cancelled -> 400
    const pastEvent = await createEvent({
      eventCode: 'PAST-CANC',
      dateTime: new Date('2024-01-01T10:00:00.000Z'),
      seatsAvailable: 10,
    });
    const pastBooking = await prisma.booking.create({
      data: {
        userId: ownerUser.id,
        eventId: pastEvent.id,
        tickets: 2,
        unitPrice: pastEvent.ticketPrice,
        totalPrice: pastEvent.ticketPrice.mul(2),
      },
    });

    const pastCancel = await ownerAgent
      .post(`/api/bookings/${pastBooking.id}/cancel`)
      .set('X-CSRF-Token', ownerCsrf);
    expect(pastCancel.status).toBe(400);

    const dbPastBooking = await prisma.booking.findUnique({ where: { id: pastBooking.id } });
    expect(dbPastBooking.status).toBe('CONFIRMED');
    expect((await prisma.event.findUnique({ where: { id: pastEvent.id } })).seatsAvailable).toBe(10);
  });

  it('makes cancelled seats immediately rebookable and allows cancelling an existing booking on a soft-deleted upcoming event', async () => {
    const tightEvent = await createEvent({ eventCode: 'REBOOK-01', seatsAvailable: 2 });
    const { agent: userAAgent, csrfToken: csrfA } = await registerUserAgent(app, {
      email: 'rebook-a@example.com',
    });
    const { agent: userBAgent, csrfToken: csrfB } = await registerUserAgent(app, {
      email: 'rebook-b@example.com',
    });
    const { agent: adminAgent, csrfToken: adminCsrf } = await createAdminAgent(app, prisma);

    // User A books all 2 seats -> sold out
    const bookA = await userAAgent
      .post(`/api/events/${tightEvent.id}/book`)
      .set('X-CSRF-Token', csrfA)
      .send({ tickets: 2 });
    expect(bookA.status).toBe(201);

    expect(
      (
        await userBAgent
          .post(`/api/events/${tightEvent.id}/book`)
          .set('X-CSRF-Token', csrfB)
          .send({ tickets: 2 })
      ).status,
    ).toBe(409);

    // User A cancels -> seats immediately available for User B
    expect(
      (
        await userAAgent
          .post(`/api/bookings/${bookA.body.booking.id}/cancel`)
          .set('X-CSRF-Token', csrfA)
      ).status,
    ).toBe(200);

    const bookB = await userBAgent
      .post(`/api/events/${tightEvent.id}/book`)
      .set('X-CSRF-Token', csrfB)
      .send({ tickets: 2 });
    expect(bookB.status).toBe(201);

    // Admin soft-deletes event while upcoming; User B can still cancel, but new bookings fail 404
    expect(
      (
        await adminAgent
          .delete(`/api/events/${tightEvent.id}`)
          .set('X-CSRF-Token', adminCsrf)
      ).status,
    ).toBe(200);

    const cancelAfterDelete = await userBAgent
      .post(`/api/bookings/${bookB.body.booking.id}/cancel`)
      .set('X-CSRF-Token', csrfB);
    expect(cancelAfterDelete.status).toBe(200);
    expect(cancelAfterDelete.body.booking.status).toBe('CANCELLED');

    expect(
      (
        await userAAgent
          .post(`/api/events/${tightEvent.id}/book`)
          .set('X-CSRF-Token', csrfA)
          .send({ tickets: 1 })
      ).status,
    ).toBe(404);
  });
});
