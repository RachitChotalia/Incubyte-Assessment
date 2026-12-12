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

describe('Master Admin Login, Admin Approval & Organiser Event Approval (Chapter 13)', () => {
  const env = loadEnv();
  const prisma = getPrismaClient();
  const app = createApp({ env });

  const sampleOrganiserEvent = {
    eventCode: 'ORG-2027-01',
    name: 'Organiser Indie Showcase',
    venue: 'Studio Theater',
    category: 'concert',
    dateTime: '2027-10-15T19:00:00.000Z',
    ticketPrice: '55.00',
    seatsAvailable: 60,
  };

  beforeEach(async () => {
    await resetTestDatabase(prisma);
  });

  afterAll(async () => {
    await disconnectPrisma();
  });

  it('authenticates MASTER_ADMIN strictly from env at /api/auth/admin/login and supports tokenVersion logout revocation', async () => {
    // Rejects wrong password uniformly
    const badAgent = request.agent(app);
    const badCsrf = await fetchCsrf(badAgent);
    const wrongPassRes = await badAgent
      .post('/api/auth/admin/login')
      .set('X-CSRF-Token', badCsrf)
      .send({ email: env.MASTER_ADMIN_EMAIL, password: 'WrongMasterPassword!' });
    expect(wrongPassRes.status).toBe(401);

    // Master Admin cannot register duplicate email on customer or admin registration
    const regCustRes = await badAgent
      .post('/api/auth/register')
      .set('X-CSRF-Token', badCsrf)
      .send({
        name: 'Fake Master',
        email: env.MASTER_ADMIN_EMAIL,
        password: 'StrongPassword123!',
      });
    expect(regCustRes.status).toBe(409);

    const regAdminRes = await badAgent
      .post('/api/auth/admin/register')
      .set('X-CSRF-Token', badCsrf)
      .send({
        name: 'Fake Master',
        email: env.MASTER_ADMIN_EMAIL,
        password: 'StrongPassword123!',
      });
    expect(regAdminRes.status).toBe(409);

    // Master Admin cannot use regular customer/organiser /api/auth/login portal
    const wrongPortalRes = await badAgent
      .post('/api/auth/login')
      .set('X-CSRF-Token', badCsrf)
      .send({ email: env.MASTER_ADMIN_EMAIL, password: env.MASTER_ADMIN_PASSWORD });
    expect(wrongPortalRes.status).toBe(403);

    // Master Admin signs in cleanly at /api/auth/admin/login
    const { agent: masterAgent, res, user, csrfToken } = await loginMasterAdminAgent(app, env);
    expect(res.status).toBe(200);
    expect(user).toMatchObject({
      email: env.MASTER_ADMIN_EMAIL,
      role: 'MASTER_ADMIN',
      adminStatus: 'APPROVED',
    });

    const meBeforeLogout = await masterAgent.get('/api/auth/me');
    expect(meBeforeLogout.status).toBe(200);
    expect(meBeforeLogout.body.user.role).toBe('MASTER_ADMIN');

    // Logout revokes session
    const logoutRes = await masterAgent
      .post('/api/auth/logout')
      .set('X-CSRF-Token', csrfToken);
    expect(logoutRes.status).toBe(200);
    expect((await masterAgent.get('/api/auth/me')).status).toBe(401);
  });

  it('requires Master Admin approval before requested admins can sign in and revokes session on rejection', async () => {
    const reqAgent = request.agent(app);
    const reqCsrf = await fetchCsrf(reqAgent);

    // Rejects privilege injection on admin register
    const injectedRes = await reqAgent
      .post('/api/auth/admin/register')
      .set('X-CSRF-Token', reqCsrf)
      .send({
        name: 'Escalate',
        email: 'escalate@example.com',
        password: 'Password123!',
        adminStatus: 'APPROVED',
      });
    expect(injectedRes.status).toBe(400);

    // Submit valid admin request -> creates PENDING admin without setting auth cookie
    const signupRes = await reqAgent
      .post('/api/auth/admin/register')
      .set('X-CSRF-Token', reqCsrf)
      .send({
        name: 'Jane Admin',
        email: 'jane.admin@example.com',
        password: 'Password123!',
      });
    expect(signupRes.status).toBe(201);
    expect(signupRes.body.user).toMatchObject({
      email: 'jane.admin@example.com',
      role: 'ADMIN',
      adminStatus: 'PENDING',
    });
    expect(signupRes.headers['set-cookie']?.some((c) => c.startsWith('access_token='))).toBeFalsy();
    expect((await reqAgent.get('/api/auth/me')).status).toBe(401);

    // Pending admin cannot log in yet at /api/auth/admin/login
    const pendingLoginRes = await reqAgent
      .post('/api/auth/admin/login')
      .set('X-CSRF-Token', reqCsrf)
      .send({ email: 'jane.admin@example.com', password: 'Password123!' });
    expect(pendingLoginRes.status).toBe(403);
    expect(pendingLoginRes.body.error.message).toMatch(/pending master admin approval/i);

    // Regular approved admin and customer cannot access Master Admin endpoints
    const { agent: regularAdminAgent, csrfToken: regularAdminCsrf } = await createAdminAgent(
      app,
      prisma,
      { email: 'other.admin@example.com' },
    );
    const { agent: customerAgent, csrfToken: customerCsrf } = await registerUserAgent(app);

    expect((await regularAdminAgent.get('/api/admin/admins')).status).toBe(403);
    expect(
      (
        await regularAdminAgent
          .post(`/api/admin/admins/${signupRes.body.user.id}/approve`)
          .set('X-CSRF-Token', regularAdminCsrf)
      ).status,
    ).toBe(403);
    expect((await customerAgent.get('/api/admin/admins')).status).toBe(403);
    expect(
      (
        await customerAgent
          .post('/api/auth/admin/login')
          .set('X-CSRF-Token', customerCsrf)
          .send({ email: 'user@example.com', password: 'Password123!' })
      ).status,
    ).toBe(403);

    // Master Admin lists pending admin requests and approves Jane
    const { agent: masterAgent, csrfToken: masterCsrf } = await loginMasterAdminAgent(app, env);
    const listRes = await masterAgent.get('/api/admin/admins');
    expect(listRes.status).toBe(200);
    expect(listRes.body.admins.some((a) => a.email === 'jane.admin@example.com')).toBe(true);

    const approveRes = await masterAgent
      .post(`/api/admin/admins/${signupRes.body.user.id}/approve`)
      .set('X-CSRF-Token', masterCsrf);
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.user.adminStatus).toBe('APPROVED');

    // Approved admin can now sign in via /api/auth/admin/login (and NOT /api/auth/login)
    const custPortalRes = await reqAgent
      .post('/api/auth/login')
      .set('X-CSRF-Token', reqCsrf)
      .send({ email: 'jane.admin@example.com', password: 'Password123!' });
    expect(custPortalRes.status).toBe(403);

    const approvedLoginRes = await reqAgent
      .post('/api/auth/admin/login')
      .set('X-CSRF-Token', reqCsrf)
      .send({ email: 'jane.admin@example.com', password: 'Password123!' });
    expect(approvedLoginRes.status).toBe(200);
    expect((await reqAgent.get('/api/auth/me')).status).toBe(200);

    // Master Admin rejects/revokes Jane -> active cookie session fails immediately and new login blocked
    const rejectRes = await masterAgent
      .post(`/api/admin/admins/${signupRes.body.user.id}/reject`)
      .set('X-CSRF-Token', masterCsrf);
    expect(rejectRes.status).toBe(200);
    expect(rejectRes.body.user.adminStatus).toBe('REJECTED');

    expect((await reqAgent.get('/api/auth/me')).status).toBe(401);
    const rejectedLoginRes = await reqAgent
      .post('/api/auth/admin/login')
      .set('X-CSRF-Token', reqCsrf)
      .send({ email: 'jane.admin@example.com', password: 'Password123!' });
    expect(rejectedLoginRes.status).toBe(403);
  });

  it('requires Admin approval before Organiser-submitted events are visible or bookable', async () => {
    const {
      agent: organiserAgent,
      csrfToken: orgCsrf,
      user: organiserUser,
    } = await registerUserAgent(app, {
      name: 'Olivia Organiser',
      email: 'organiser@example.com',
      role: 'ORGANISER',
    });
    expect(organiserUser.role).toBe('ORGANISER');

    const { agent: customerAgent, csrfToken: custCsrf } = await registerUserAgent(app, {
      email: 'buyer@example.com',
    });
    const { agent: adminAgent, csrfToken: adminCsrf } = await createAdminAgent(app, prisma);

    // Organiser submits two events -> start PENDING
    const submitRes = await organiserAgent
      .post('/api/events')
      .set('X-CSRF-Token', orgCsrf)
      .send(sampleOrganiserEvent);
    expect(submitRes.status).toBe(201);
    expect(submitRes.body.event).toMatchObject({
      eventCode: 'ORG-2027-01',
      approvalStatus: 'PENDING',
      organiserId: organiserUser.id,
    });
    const pendingId = submitRes.body.event.id;

    const secondSubmitRes = await organiserAgent
      .post('/api/events')
      .set('X-CSRF-Token', orgCsrf)
      .send({ ...sampleOrganiserEvent, eventCode: 'ORG-2027-02', name: 'Rejected Indie Gig' });
    expect(secondSubmitRes.status).toBe(201);
    const rejectedId = secondSubmitRes.body.event.id;

    // Organiser sees both submissions in /api/events/mine
    const mineRes = await organiserAgent.get('/api/events/mine');
    expect(mineRes.status).toBe(200);
    expect(mineRes.body.events).toHaveLength(2);

    // Pending events are NOT in catalog /search /detail and CANNOT be booked by customer
    expect((await customerAgent.get('/api/events')).body.events).toHaveLength(0);
    expect((await customerAgent.get('/api/events/search?q=Indie')).body.events).toHaveLength(0);
    expect((await customerAgent.get(`/api/events/${pendingId}`)).status).toBe(404);
    expect(
      (
        await customerAgent
          .post(`/api/events/${pendingId}/book`)
          .set('X-CSRF-Token', custCsrf)
          .send({ tickets: 1 })
      ).status,
    ).toBe(404);

    // Organiser cannot self-approve, update, add seats, or list pending admin queue
    expect((await organiserAgent.get('/api/events/pending')).status).toBe(403);
    expect(
      (
        await organiserAgent
          .post(`/api/events/${pendingId}/approve`)
          .set('X-CSRF-Token', orgCsrf)
      ).status,
    ).toBe(403);
    expect(
      (
        await organiserAgent
          .put(`/api/events/${pendingId}`)
          .set('X-CSRF-Token', orgCsrf)
          .send({ name: 'Bypass' })
      ).status,
    ).toBe(403);

    // Admin sees both pending events and approves one, rejects the other
    const pendingRes = await adminAgent.get('/api/events/pending');
    expect(pendingRes.status).toBe(200);
    expect(pendingRes.body.events).toHaveLength(2);
    expect(pendingRes.body.events[0].organiser).toMatchObject({
      id: organiserUser.id,
      email: 'organiser@example.com',
    });

    const approveEventRes = await adminAgent
      .post(`/api/events/${pendingId}/approve`)
      .set('X-CSRF-Token', adminCsrf);
    expect(approveEventRes.status).toBe(200);
    expect(approveEventRes.body.event.approvalStatus).toBe('APPROVED');

    const rejectEventRes = await adminAgent
      .post(`/api/events/${rejectedId}/reject`)
      .set('X-CSRF-Token', adminCsrf);
    expect(rejectEventRes.status).toBe(200);
    expect(rejectEventRes.body.event.approvalStatus).toBe('REJECTED');

    // Now approved event appears in discovery and is bookable; rejected stays hidden & unbookable
    const visibleRes = await customerAgent.get('/api/events');
    expect(visibleRes.body.events.map((e) => e.id)).toEqual([pendingId]);

    const bookApprovedRes = await customerAgent
      .post(`/api/events/${pendingId}/book`)
      .set('X-CSRF-Token', custCsrf)
      .send({ tickets: 2 });
    expect(bookApprovedRes.status).toBe(201);

    expect(
      (
        await customerAgent
          .post(`/api/events/${rejectedId}/book`)
          .set('X-CSRF-Token', custCsrf)
          .send({ tickets: 1 })
      ).status,
    ).toBe(404);
  });
});
