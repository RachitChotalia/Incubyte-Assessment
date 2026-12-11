import { Prisma } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { disconnectPrisma, getPrismaClient } from '../../src/config/db.js';
import { loadEnv } from '../../src/config/env.js';
import { createAdminAgent, fetchCsrf, registerUserAgent } from '../helpers/authHelper.js';
import { resetTestDatabase } from '../helpers/testDb.js';

describe('Event Management APIs (Chapter 5)', () => {
  const env = loadEnv();
  const prisma = getPrismaClient();
  const app = createApp({ env });

  const sampleEventPayload = {
    eventCode: 'CONF-2027-01',
    name: 'Global Dev Summit',
    venue: 'Grand Convention Center',
    category: 'conference',
    dateTime: '2027-09-15T10:00:00.000Z',
    ticketPrice: 149.99,
    seatsAvailable: 100,
  };

  beforeEach(async () => {
    await resetTestDatabase(prisma);
  });

  afterAll(async () => {
    await disconnectPrisma();
  });

  it('enforces authentication (401), admin role (403), and CSRF (403) across all event management endpoints', async () => {
    const { agent: adminAgent, csrfToken: adminCsrf } = await createAdminAgent(app, prisma);
    const { agent: customerAgent, csrfToken: customerCsrf } = await registerUserAgent(app);

    const created = await adminAgent
      .post('/api/events')
      .set('X-CSRF-Token', adminCsrf)
      .send(sampleEventPayload);
    expect(created.status).toBe(201);
    const eventId = created.body.event.id;

    // Unauthenticated (with valid CSRF) -> 401
    const unauthAgent = request.agent(app);
    const unauthCsrf = await fetchCsrf(unauthAgent);
    expect(
      (await unauthAgent.post('/api/events').set('X-CSRF-Token', unauthCsrf).send(sampleEventPayload))
        .status,
    ).toBe(401);
    expect(
      (await unauthAgent.put(`/api/events/${eventId}`).set('X-CSRF-Token', unauthCsrf).send({ name: 'X' }))
        .status,
    ).toBe(401);
    expect(
      (await unauthAgent.delete(`/api/events/${eventId}`).set('X-CSRF-Token', unauthCsrf)).status,
    ).toBe(401);
    expect(
      (
        await unauthAgent
          .post(`/api/events/${eventId}/add-seats`)
          .set('X-CSRF-Token', unauthCsrf)
          .send({ seats: 10 })
      ).status,
    ).toBe(401);

    // Customer -> 403 FORBIDDEN
    expect(
      (await customerAgent.post('/api/events').set('X-CSRF-Token', customerCsrf).send(sampleEventPayload))
        .status,
    ).toBe(403);
    expect(
      (
        await customerAgent
          .put(`/api/events/${eventId}`)
          .set('X-CSRF-Token', customerCsrf)
          .send({ name: 'Hacked' })
      ).status,
    ).toBe(403);
    expect(
      (await customerAgent.delete(`/api/events/${eventId}`).set('X-CSRF-Token', customerCsrf))
        .status,
    ).toBe(403);
    expect(
      (
        await customerAgent
          .post(`/api/events/${eventId}/add-seats`)
          .set('X-CSRF-Token', customerCsrf)
          .send({ seats: 10 })
      ).status,
    ).toBe(403);

    // Admin without CSRF -> 403
    expect((await adminAgent.post('/api/events').send(sampleEventPayload)).status).toBe(403);
  });

  it('creates an event as admin and rejects duplicate event codes (including case-insensitive and concurrent duplicates)', async () => {
    const { agent: adminAgent, csrfToken } = await createAdminAgent(app, prisma);

    const res = await adminAgent
      .post('/api/events')
      .set('X-CSRF-Token', csrfToken)
      .send(sampleEventPayload);

    expect(res.status).toBe(201);
    expect(res.body.event).toMatchObject({
      eventCode: 'CONF-2027-01',
      name: 'Global Dev Summit',
      venue: 'Grand Convention Center',
      category: 'conference',
      ticketPrice: '149.99',
      seatsAvailable: 100,
    });
    expect(res.body.event.id).toBeTruthy();

    // Case-insensitive duplicate rejection
    const dupCaseRes = await adminAgent
      .post('/api/events')
      .set('X-CSRF-Token', csrfToken)
      .send({ ...sampleEventPayload, eventCode: 'conf-2027-01', name: 'Other Summit' });
    expect(dupCaseRes.status).toBe(409);
    expect(dupCaseRes.body.error.code).toBe('CONFLICT');

    // Concurrent duplicate creation race with identical code
    const [r1, r2] = await Promise.all([
      adminAgent
        .post('/api/events')
        .set('X-CSRF-Token', csrfToken)
        .send({ ...sampleEventPayload, eventCode: 'RACE-EVT-01' }),
      adminAgent
        .post('/api/events')
        .set('X-CSRF-Token', csrfToken)
        .send({ ...sampleEventPayload, eventCode: 'RACE-EVT-01' }),
    ]);
    expect([r1.status, r2.status].sort()).toEqual([201, 409]);
  });

  it('updates event details, preserves same eventCode, rejects colliding eventCodes, and rejects invalid/missing IDs', async () => {
    const { agent: adminAgent, csrfToken } = await createAdminAgent(app, prisma);

    const e1 = await adminAgent
      .post('/api/events')
      .set('X-CSRF-Token', csrfToken)
      .send(sampleEventPayload);
    const e2 = await adminAgent
      .post('/api/events')
      .set('X-CSRF-Token', csrfToken)
      .send({ ...sampleEventPayload, eventCode: 'CONF-2027-02', name: 'Second Summit' });

    // Keeping own eventCode while updating other fields succeeds
    const sameCodeUpdate = await adminAgent
      .put(`/api/events/${e1.body.event.id}`)
      .set('X-CSRF-Token', csrfToken)
      .send({
        eventCode: 'CONF-2027-01',
        name: 'Updated Global Dev Summit',
        ticketPrice: 175.5,
      });
    expect(sameCodeUpdate.status).toBe(200);
    expect(sameCodeUpdate.body.event.name).toBe('Updated Global Dev Summit');
    expect(sameCodeUpdate.body.event.ticketPrice).toBe('175.50');

    // Colliding with another event's code fails with 409
    const collidingUpdate = await adminAgent
      .put(`/api/events/${e1.body.event.id}`)
      .set('X-CSRF-Token', csrfToken)
      .send({ eventCode: 'conf-2027-02' });
    expect(collidingUpdate.status).toBe(409);
    expect(collidingUpdate.body.error.code).toBe('CONFLICT');
    expect(e2.body.event.id).toBeTruthy();

    // Missing event -> 404; malformed UUID -> 400 across update, delete, add-seats
    const missingId = '11111111-1111-4111-8111-111111111111';
    expect(
      (
        await adminAgent
          .put(`/api/events/${missingId}`)
          .set('X-CSRF-Token', csrfToken)
          .send({ name: 'Ghost' })
      ).status,
    ).toBe(404);
    expect(
      (await adminAgent.delete(`/api/events/${missingId}`).set('X-CSRF-Token', csrfToken)).status,
    ).toBe(404);
    expect(
      (
        await adminAgent
          .post(`/api/events/${missingId}/add-seats`)
          .set('X-CSRF-Token', csrfToken)
          .send({ seats: 5 })
      ).status,
    ).toBe(404);

    for (const badReq of [
      adminAgent.put('/api/events/not-a-uuid').set('X-CSRF-Token', csrfToken).send({ name: 'Bad' }),
      adminAgent.delete('/api/events/not-a-uuid').set('X-CSRF-Token', csrfToken),
      adminAgent.post('/api/events/not-a-uuid/add-seats').set('X-CSRF-Token', csrfToken).send({ seats: 5 }),
    ]) {
      expect((await badReq).status).toBe(400);
    }
  });

  it('soft-deletes an event, preserves existing booking history, and blocks updates/add-seats/re-deletes', async () => {
    const { agent: adminAgent, csrfToken } = await createAdminAgent(app, prisma);
    const { user: customer } = await registerUserAgent(app, { email: 'booker@example.com' });

    const created = await adminAgent
      .post('/api/events')
      .set('X-CSRF-Token', csrfToken)
      .send(sampleEventPayload);
    const eventId = created.body.event.id;

    // Seed an existing booking directly to confirm soft-delete preserves booking history
    const booking = await prisma.booking.create({
      data: {
        userId: customer.id,
        eventId,
        tickets: 2,
        unitPrice: new Prisma.Decimal('149.99'),
        totalPrice: new Prisma.Decimal('299.98'),
      },
    });

    const delRes = await adminAgent
      .delete(`/api/events/${eventId}`)
      .set('X-CSRF-Token', csrfToken);
    expect(delRes.status).toBe(200);

    const dbEvent = await prisma.event.findUnique({ where: { id: eventId } });
    expect(dbEvent.deletedAt).toBeInstanceOf(Date);

    const dbBooking = await prisma.booking.findUnique({ where: { id: booking.id } });
    expect(dbBooking).toBeTruthy();
    expect(dbBooking.totalPrice.toString()).toBe('299.98');

    // Subsequent delete, update, or add-seats on soft-deleted event -> 404
    expect(
      (await adminAgent.delete(`/api/events/${eventId}`).set('X-CSRF-Token', csrfToken)).status,
    ).toBe(404);
    expect(
      (
        await adminAgent
          .put(`/api/events/${eventId}`)
          .set('X-CSRF-Token', csrfToken)
          .send({ name: 'Resurrected' })
      ).status,
    ).toBe(404);
    expect(
      (
        await adminAgent
          .post(`/api/events/${eventId}/add-seats`)
          .set('X-CSRF-Token', csrfToken)
          .send({ seats: 10 })
      ).status,
    ).toBe(404);
  });

  it('adds seats atomically and handles concurrent add-seats requests without lost updates', async () => {
    const { agent: adminAgent, csrfToken } = await createAdminAgent(app, prisma);

    const created = await adminAgent
      .post('/api/events')
      .set('X-CSRF-Token', csrfToken)
      .send({ ...sampleEventPayload, seatsAvailable: 10 });
    const eventId = created.body.event.id;

    // Invalid seat counts rejected without altering seatsAvailable
    for (const badBody of [{ seats: 0 }, { seats: -5 }, { seats: 2.5 }, { seats: '10' }]) {
      const badRes = await adminAgent
        .post(`/api/events/${eventId}/add-seats`)
        .set('X-CSRF-Token', csrfToken)
        .send(badBody);
      expect(badRes.status).toBe(400);
    }

    // Concurrent seat additions (+20 and +30)
    const [add1, add2] = await Promise.all([
      adminAgent
        .post(`/api/events/${eventId}/add-seats`)
        .set('X-CSRF-Token', csrfToken)
        .send({ seats: 20 }),
      adminAgent
        .post(`/api/events/${eventId}/add-seats`)
        .set('X-CSRF-Token', csrfToken)
        .send({ seats: 30 }),
    ]);

    expect(add1.status).toBe(200);
    expect(add2.status).toBe(200);

    const finalEvent = await prisma.event.findUnique({ where: { id: eventId } });
    expect(finalEvent.seatsAvailable).toBe(60);
  });
});
