import { Prisma } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { disconnectPrisma, getPrismaClient } from '../../src/config/db.js';
import { loadEnv } from '../../src/config/env.js';
import {
  createAdminAgent,
  fetchCsrf,
  loginMasterAdminAgent,
  registerUserAgent,
} from '../helpers/authHelper.js';
import { resetTestDatabase } from '../helpers/testDb.js';

describe('Integration, Security & Edge-Case Matrix (Chapter 14)', () => {
  const env = loadEnv();
  const prisma = getPrismaClient();
  const app = createApp({ env });

  beforeEach(async () => {
    await resetTestDatabase(prisma);
  });

  afterAll(async () => {
    await disconnectPrisma();
  });

  it('prevents concurrent duplicate /api/auth/admin/register races and protects role boundaries in /api/admin/admins', async () => {
    const a1 = request.agent(app);
    const a2 = request.agent(app);
    const [csrf1, csrf2] = await Promise.all([fetchCsrf(a1), fetchCsrf(a2)]);

    const [r1, r2] = await Promise.all([
      a1
        .post('/api/auth/admin/register')
        .set('X-CSRF-Token', csrf1)
        .send({ name: 'Race Admin 1', email: '  RaceAdmin@Example.com ', password: 'Password123!' }),
      a2
        .post('/api/auth/admin/register')
        .set('X-CSRF-Token', csrf2)
        .send({ name: 'Race Admin 2', email: 'raceadmin@example.com', password: 'Password123!' }),
    ]);

    expect([r1.status, r2.status].sort()).toEqual([201, 409]);

    const { agent: masterAgent, csrfToken: masterCsrf, user: masterUser } =
      await loginMasterAdminAgent(app, env);
    const { user: customerUser } = await registerUserAgent(app, { email: 'cust@example.com' });

    // Missing CSRF on Master Admin approval route -> 403
    const createdAdminId = (r1.status === 201 ? r1 : r2).body.user.id;
    expect((await masterAgent.post(`/api/admin/admins/${createdAdminId}/approve`)).status).toBe(403);

    // Non-UUID -> 400; non-ADMIN IDs (CUSTOMER / MASTER_ADMIN / missing UUID) -> 404
    expect(
      (
        await masterAgent
          .post('/api/admin/admins/not-a-uuid/approve')
          .set('X-CSRF-Token', masterCsrf)
      ).status,
    ).toBe(400);
    expect(
      (
        await masterAgent
          .post(`/api/admin/admins/${customerUser.id}/approve`)
          .set('X-CSRF-Token', masterCsrf)
      ).status,
    ).toBe(404);
    expect(
      (
        await masterAgent
          .post(`/api/admin/admins/${masterUser.id}/reject`)
          .set('X-CSRF-Token', masterCsrf)
      ).status,
    ).toBe(404);
    expect(
      (
        await masterAgent
          .post('/api/admin/admins/11111111-1111-4111-8111-111111111111/reject')
          .set('X-CSRF-Token', masterCsrf)
      ).status,
    ).toBe(404);
  });

  it('prevents portal user enumeration when wrong password is submitted on either login portal', async () => {
    const { agent: custAgent, csrfToken: custCsrf } = await registerUserAgent(app, {
      email: 'enum-cust@example.com',
      password: 'CorrectPassword123!',
    });
    await createAdminAgent(app, prisma, {
      email: 'enum-admin@example.com',
      password: 'CorrectPassword123!',
    });

    // Customer email with wrong password on admin login -> uniform 401 (does NOT leak role with 403!)
    const custWrongOnAdmin = await custAgent
      .post('/api/auth/admin/login')
      .set('X-CSRF-Token', custCsrf)
      .send({ email: 'enum-cust@example.com', password: 'WrongPassword!' });
    const unknownOnAdmin = await custAgent
      .post('/api/auth/admin/login')
      .set('X-CSRF-Token', custCsrf)
      .send({ email: 'nonexistent@example.com', password: 'WrongPassword!' });

    expect(custWrongOnAdmin.status).toBe(401);
    expect(unknownOnAdmin.status).toBe(401);
    expect(custWrongOnAdmin.body.error.message).toBe(unknownOnAdmin.body.error.message);

    // Admin email with wrong password on regular login -> uniform 401
    const adminWrongOnMain = await custAgent
      .post('/api/auth/login')
      .set('X-CSRF-Token', custCsrf)
      .send({ email: 'enum-admin@example.com', password: 'WrongPassword!' });
    expect(adminWrongOnMain.status).toBe(401);
    expect(adminWrongOnMain.body.error.message).toBe(unknownOnAdmin.body.error.message);
  });

  it('enforces atomic event approval state transitions, rejects approving past events, and handles concurrent approve/reject race', async () => {
    const { agent: organiserAgent, csrfToken: orgCsrf } = await registerUserAgent(app, {
      email: 'org-edge@example.com',
      role: 'ORGANISER',
    });
    const { agent: admin1, csrfToken: csrf1 } = await createAdminAgent(app, prisma, {
      email: 'adm1@example.com',
    });
    const { agent: admin2, csrfToken: csrf2 } = await createAdminAgent(app, prisma, {
      email: 'adm2@example.com',
    });

    // Submit upcoming event
    const createRes = await organiserAgent
      .post('/api/events')
      .set('X-CSRF-Token', orgCsrf)
      .send({
        eventCode: 'RACE-APP-1',
        name: 'Concurrent Approval Show',
        venue: 'Hall B',
        category: 'theatre',
        dateTime: '2028-05-01T18:00:00.000Z',
        ticketPrice: '40.00',
        seatsAvailable: 30,
      });
    const raceEventId = createRes.body.event.id;

    // Concurrent approve + reject race -> exactly one 200 and one 409 (or approved wins, reject fails cleanly)
    const [approveAttempt, rejectAttempt] = await Promise.all([
      admin1.post(`/api/events/${raceEventId}/approve`).set('X-CSRF-Token', csrf1),
      admin2.post(`/api/events/${raceEventId}/reject`).set('X-CSRF-Token', csrf2),
    ]);
    expect([approveAttempt.status, rejectAttempt.status].sort()).toEqual([200, 409]);

    // Missing UUID -> 404
    const missingId = '11111111-1111-4111-8111-111111111111';
    expect(
      (await admin1.post(`/api/events/${missingId}/approve`).set('X-CSRF-Token', csrf1)).status,
    ).toBe(404);
    expect(
      (await admin1.post(`/api/events/${missingId}/reject`).set('X-CSRF-Token', csrf1)).status,
    ).toBe(404);

    // Past pending event cannot be approved -> 400
    const pastPending = await prisma.event.create({
      data: {
        eventCode: 'PAST-PEND',
        name: 'Expired Pending Submission',
        venue: 'Old Venue',
        category: 'concert',
        dateTime: new Date('2020-01-01T10:00:00.000Z'),
        ticketPrice: new Prisma.Decimal('25.00'),
        seatsAvailable: 10,
        approvalStatus: 'PENDING',
      },
    });
    const approvePastRes = await admin1
      .post(`/api/events/${pastPending.id}/approve`)
      .set('X-CSRF-Token', csrf1);
    expect(approvePastRes.status).toBe(400);

    // Already approved event cannot be approved again -> 409
    const directApproved = await admin1
      .post('/api/events')
      .set('X-CSRF-Token', csrf1)
      .send({
        eventCode: 'DIR-APP-1',
        name: 'Direct Admin Event',
        venue: 'Main Arena',
        category: 'sports',
        dateTime: '2028-06-01T18:00:00.000Z',
        ticketPrice: '75.00',
        seatsAvailable: 50,
      });
    expect(
      (
        await admin1
          .post(`/api/events/${directApproved.body.event.id}/approve`)
          .set('X-CSRF-Token', csrf1)
      ).status,
    ).toBe(409);
  });

  it('maintains booking consistency during concurrent book vs soft-delete and verifies full multi-role workflow', async () => {
    const { agent: masterAgent, csrfToken: masterCsrf } = await loginMasterAdminAgent(app, env);

    // 1. Prospective Admin submits request -> Master Admin approves -> Admin logs in
    const newAdminAgent = request.agent(app);
    const reqCsrf = await fetchCsrf(newAdminAgent);
    const adminReqRes = await newAdminAgent
      .post('/api/auth/admin/register')
      .set('X-CSRF-Token', reqCsrf)
      .send({ name: 'Workflow Admin', email: 'wf.admin@example.com', password: 'Password123!' });
    const adminId = adminReqRes.body.user.id;

    await masterAgent
      .post(`/api/admin/admins/${adminId}/approve`)
      .set('X-CSRF-Token', masterCsrf);

    const adminLoginRes = await newAdminAgent
      .post('/api/auth/admin/login')
      .set('X-CSRF-Token', reqCsrf)
      .send({ email: 'wf.admin@example.com', password: 'Password123!' });
    expect(adminLoginRes.status).toBe(200);
    const adminCsrf = adminLoginRes.body.csrfToken;

    // 2. Organiser submits event -> Approved Admin approves it
    const { agent: orgAgent, csrfToken: orgCsrf } = await registerUserAgent(app, {
      name: 'Workflow Organiser',
      email: 'wf.org@example.com',
      role: 'ORGANISER',
    });
    const orgEventRes = await orgAgent
      .post('/api/events')
      .set('X-CSRF-Token', orgCsrf)
      .send({
        eventCode: 'WF-2028-01',
        name: 'End To End Concert',
        venue: 'Symphony Hall',
        category: 'concert',
        dateTime: '2028-11-10T20:00:00.000Z',
        ticketPrice: '33.33',
        seatsAvailable: 20,
      });
    const eventId = orgEventRes.body.event.id;

    const approvedEventRes = await newAdminAgent
      .post(`/api/events/${eventId}/approve`)
      .set('X-CSRF-Token', adminCsrf);
    expect(approvedEventRes.status).toBe(200);

    // 3. Customer searches, books 3 tickets (exact decimal total = 99.99), cancels, then concurrent book vs soft-delete
    const { agent: custAgent, csrfToken: custCsrf } = await registerUserAgent(app, {
      email: 'wf.cust@example.com',
    });

    const searchRes = await custAgent.get('/api/events/search?q=Symphony');
    expect(searchRes.body.events.map((e) => e.id)).toEqual([eventId]);

    const bookRes = await custAgent
      .post(`/api/events/${eventId}/book`)
      .set('X-CSRF-Token', custCsrf)
      .set('Idempotency-Key', 'wf-idem-1')
      .send({ tickets: 3 });
    expect(bookRes.status).toBe(201);
    expect(bookRes.body.booking.totalPrice).toBe('99.99');

    const cancelRes = await custAgent
      .post(`/api/bookings/${bookRes.body.booking.id}/cancel`)
      .set('X-CSRF-Token', custCsrf);
    expect(cancelRes.status).toBe(200);

    // Concurrent book + soft-delete race
    const [raceBook, raceDelete] = await Promise.all([
      custAgent
        .post(`/api/events/${eventId}/book`)
        .set('X-CSRF-Token', custCsrf)
        .send({ tickets: 2 }),
      newAdminAgent
        .delete(`/api/events/${eventId}`)
        .set('X-CSRF-Token', adminCsrf),
    ]);
    expect(raceDelete.status).toBe(200);
    expect([201, 404]).toContain(raceBook.status);

    // If booking won before soft-delete, history remains readable in /api/bookings/me!
    const historyRes = await custAgent.get('/api/bookings/me');
    expect(historyRes.status).toBe(200);
    expect(historyRes.body.bookings.length).toBeGreaterThanOrEqual(1);
    expect(historyRes.body.bookings[0].event.isDeleted).toBe(true);
  });
});
