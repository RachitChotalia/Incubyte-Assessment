import bcrypt from 'bcrypt';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { disconnectPrisma, getPrismaClient } from '../../src/config/db.js';
import { loadEnv } from '../../src/config/env.js';
import { authenticate } from '../../src/middleware/authenticate.js';
import { requireOwnership, requireRole } from '../../src/middleware/authorize.js';
import { resetTestDatabase } from '../helpers/testDb.js';
import { extractCookies, fetchCsrf } from '../helpers/authHelper.js';

describe('Authentication, Authorization & Security Integration (Chapter 4)', () => {
  const env = loadEnv();
  const prisma = getPrismaClient();
  const app = createApp({ env });

  beforeEach(async () => {
    await resetTestDatabase(prisma);
  });

  afterAll(async () => {
    await disconnectPrisma();
  });

  it('registers a customer, sets HTTP-only JWT + signed CSRF cookies, and omits passwordHash', async () => {
    const agent = request.agent(app);
    const csrfToken = await fetchCsrf(agent);

    const res = await agent
      .post('/api/auth/register')
      .set('X-CSRF-Token', csrfToken)
      .send({
        name: 'Alice Customer',
        email: '  Alice@Example.com ',
        password: 'StrongPassword123!',
      });

    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({
      name: 'Alice Customer',
      email: 'alice@example.com',
      role: 'CUSTOMER',
    });
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(res.body.csrfToken).toMatch(/^[a-f0-9]{64}\.[a-f0-9]{64}$/);

    const setCookies = res.headers['set-cookie'] || [];
    const accessCookieHeader = setCookies.find((c) => c.startsWith('access_token='));
    const csrfCookieHeader = setCookies.find((c) => c.startsWith('csrf_token='));

    expect(accessCookieHeader).toContain('HttpOnly');
    expect(accessCookieHeader).toContain('SameSite=Lax');
    expect(accessCookieHeader).toContain('Max-Age=7200');
    expect(csrfCookieHeader).toContain('HttpOnly');

    const dbUser = await prisma.user.findUnique({ where: { email: 'alice@example.com' } });
    expect(dbUser).toBeTruthy();
    expect(dbUser.passwordHash).not.toBe('StrongPassword123!');
    expect(await bcrypt.compare('StrongPassword123!', dbUser.passwordHash)).toBe(true);
  });

  it('blocks privilege escalation via role/tokenVersion injection and duplicate emails during registration', async () => {
    const agent = request.agent(app);
    const csrfToken = await fetchCsrf(agent);

    const escalationRes = await agent
      .post('/api/auth/register')
      .set('X-CSRF-Token', csrfToken)
      .send({
        name: 'Hacker',
        email: 'hacker@example.com',
        password: 'StrongPassword123!',
        role: 'ADMIN',
      });

    expect(escalationRes.status).toBe(400);
    expect(escalationRes.body.error.code).toBe('VALIDATION_ERROR');
    expect(await prisma.user.findUnique({ where: { email: 'hacker@example.com' } })).toBeNull();

    const firstReg = await agent
      .post('/api/auth/register')
      .set('X-CSRF-Token', csrfToken)
      .send({
        name: 'First User',
        email: 'dup@example.com',
        password: 'StrongPassword123!',
      });

    const dupRes = await agent
      .post('/api/auth/register')
      .set('X-CSRF-Token', firstReg.body.csrfToken)
      .send({
        name: 'Second User',
        email: 'DUP@example.com',
        password: 'StrongPassword123!',
      });

    expect(dupRes.status).toBe(409);
    expect(dupRes.body.error.code).toBe('CONFLICT');
  });

  it('logs in with valid credentials, rejects invalid credentials uniformly, and hydrates /api/auth/me', async () => {
    const agent = request.agent(app);
    let csrfToken = await fetchCsrf(agent);

    const regRes = await agent
      .post('/api/auth/register')
      .set('X-CSRF-Token', csrfToken)
      .send({
        name: 'Bob',
        email: 'bob@example.com',
        password: 'Password123!',
      });
    csrfToken = regRes.body.csrfToken;

    const wrongPassRes = await request(app)
      .post('/api/auth/login')
      .set('Cookie', `csrf_token=${csrfToken}`)
      .set('X-CSRF-Token', csrfToken)
      .send({ email: 'bob@example.com', password: 'WrongPassword!' });

    const unknownUserRes = await request(app)
      .post('/api/auth/login')
      .set('Cookie', `csrf_token=${csrfToken}`)
      .set('X-CSRF-Token', csrfToken)
      .send({ email: 'nobody@example.com', password: 'WrongPassword!' });

    expect(wrongPassRes.status).toBe(401);
    expect(unknownUserRes.status).toBe(401);
    expect(wrongPassRes.body.error.message).toBe(unknownUserRes.body.error.message);

    const loginRes = await agent
      .post('/api/auth/login')
      .set('X-CSRF-Token', csrfToken)
      .send({ email: 'BOB@example.com', password: 'Password123!' });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.user.email).toBe('bob@example.com');
    csrfToken = loginRes.body.csrfToken;

    const meRes = await agent.get('/api/auth/me');
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.email).toBe('bob@example.com');
    expect(meRes.body.csrfToken).toBeTruthy();
  });

  it('revokes ALL active sessions on logout via tokenVersion so stolen cookies cannot be reused', async () => {
    const csrfRes = await request(app).get('/api/auth/csrf');
    const csrfCookie = extractCookies(csrfRes.headers['set-cookie']).csrf_token;
    const csrfToken = csrfRes.body.csrfToken;

    await request(app)
      .post('/api/auth/register')
      .set('Cookie', `csrf_token=${csrfCookie}`)
      .set('X-CSRF-Token', csrfToken)
      .send({
        name: 'Multi Session User',
        email: 'sessions@example.com',
        password: 'Password123!',
      });

    // Simulate two separate devices/sessions logging in
    const device1Login = await request(app)
      .post('/api/auth/login')
      .set('Cookie', `csrf_token=${csrfCookie}`)
      .set('X-CSRF-Token', csrfToken)
      .send({ email: 'sessions@example.com', password: 'Password123!' });
    const device1Cookies = extractCookies(device1Login.headers['set-cookie']);

    const device2Login = await request(app)
      .post('/api/auth/login')
      .set('Cookie', `csrf_token=${csrfCookie}`)
      .set('X-CSRF-Token', csrfToken)
      .send({ email: 'sessions@example.com', password: 'Password123!' });
    const device2Cookies = extractCookies(device2Login.headers['set-cookie']);

    // Both devices work before logout
    expect(
      (await request(app).get('/api/auth/me').set('Cookie', `access_token=${device1Cookies.access_token}`)).status,
    ).toBe(200);
    expect(
      (await request(app).get('/api/auth/me').set('Cookie', `access_token=${device2Cookies.access_token}`)).status,
    ).toBe(200);

    // Device 1 logs out -> increments tokenVersion
    const logoutRes = await request(app)
      .post('/api/auth/logout')
      .set('Cookie', `access_token=${device1Cookies.access_token}; csrf_token=${device1Cookies.csrf_token}`)
      .set('X-CSRF-Token', device1Login.body.csrfToken);

    expect(logoutRes.status).toBe(200);

    // Replaying Device 1 OR Device 2 cookies must now fail with 401
    const replayDevice1 = await request(app)
      .get('/api/auth/me')
      .set('Cookie', `access_token=${device1Cookies.access_token}`);
    const replayDevice2 = await request(app)
      .get('/api/auth/me')
      .set('Cookie', `access_token=${device2Cookies.access_token}`);

    expect(replayDevice1.status).toBe(401);
    expect(replayDevice2.status).toBe(401);

    // Re-logging in succeeds with incremented tokenVersion
    const freshLogin = await request(app)
      .post('/api/auth/login')
      .set('Cookie', `csrf_token=${csrfCookie}`)
      .set('X-CSRF-Token', csrfToken)
      .send({ email: 'sessions@example.com', password: 'Password123!' });
    expect(freshLogin.status).toBe(200);
  });

  it('rejects unauthenticated, forged, CSRF-missing, and untrusted-origin requests', async () => {
    const agent = request.agent(app);
    const csrfToken = await fetchCsrf(agent);

    // Unauthenticated /me
    expect((await request(app).get('/api/auth/me')).status).toBe(401);

    // Missing CSRF on register
    const noCsrfRes = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Test', email: 'nocsrf@example.com', password: 'Password123!' });
    expect(noCsrfRes.status).toBe(403);

    // Forged/unsigned CSRF token
    const fakeCsrfRes = await request(app)
      .post('/api/auth/register')
      .set('Cookie', 'csrf_token=fake-token')
      .set('X-CSRF-Token', 'fake-token')
      .send({ name: 'Test', email: 'fakecsrf@example.com', password: 'Password123!' });
    expect(fakeCsrfRes.status).toBe(403);

    // Untrusted Origin header even with valid CSRF token
    const evilOriginRes = await agent
      .post('/api/auth/register')
      .set('X-CSRF-Token', csrfToken)
      .set('Origin', 'https://attacker.example.com')
      .send({ name: 'Test', email: 'evil@example.com', password: 'Password123!' });
    expect(evilOriginRes.status).toBe(403);

    // Register valid user and confirm Authorization Bearer header alone & tampered cookies are rejected
    const regRes = await agent
      .post('/api/auth/register')
      .set('X-CSRF-Token', csrfToken)
      .send({ name: 'Cookie User', email: 'cookieonly@example.com', password: 'Password123!' });
    const cookies = extractCookies(regRes.headers['set-cookie']);

    const bearerOnlyRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${cookies.access_token}`);
    expect(bearerOnlyRes.status).toBe(401);

    const tamperedCookieRes = await request(app)
      .get('/api/auth/me')
      .set('Cookie', `access_token=${cookies.access_token.slice(0, -4)}zzzz`);
    expect(tamperedCookieRes.status).toBe(401);

    // Logout without valid CSRF token must be blocked with 403
    const logoutNoCsrfRes = await request(app)
      .post('/api/auth/logout')
      .set('Cookie', `access_token=${cookies.access_token}; csrf_token=${cookies.csrf_token}`);
    expect(logoutNoCsrfRes.status).toBe(403);
  });

  it('sets Secure cookie attribute when NODE_ENV is production and enforces auth rate limiting', async () => {
    const prodApp = createApp({
      env: { ...env, NODE_ENV: 'production', RATE_LIMIT_ENABLED: true },
      authRateLimitMax: 2,
    });

    const csrfRes = await request(prodApp).get('/api/auth/csrf');
    const csrfCookieHeader = csrfRes.headers['set-cookie'].find((c) => c.startsWith('csrf_token='));
    expect(csrfCookieHeader).toContain('Secure');

    const csrfCookie = extractCookies(csrfRes.headers['set-cookie']).csrf_token;
    const csrfToken = csrfRes.body.csrfToken;

    await request(prodApp)
      .post('/api/auth/login')
      .set('Cookie', `csrf_token=${csrfCookie}`)
      .set('X-CSRF-Token', csrfToken)
      .send({ email: 'a@b.com', password: 'Password123!' });

    await request(prodApp)
      .post('/api/auth/login')
      .set('Cookie', `csrf_token=${csrfCookie}`)
      .set('X-CSRF-Token', csrfToken)
      .send({ email: 'a@b.com', password: 'Password123!' });

    const rateLimitedRes = await request(prodApp)
      .post('/api/auth/login')
      .set('Cookie', `csrf_token=${csrfCookie}`)
      .set('X-CSRF-Token', csrfToken)
      .send({ email: 'a@b.com', password: 'Password123!' });

    expect(rateLimitedRes.status).toBe(429);
    expect(rateLimitedRes.body.error.code).toBe('TOO_MANY_REQUESTS');
  });

  it('enforces RBAC (ADMIN vs CUSTOMER) and resource ownership on protected endpoints', async () => {
    const gatedApp = createApp({
      env,
      configureRoutes(router) {
        const authGuard = authenticate({ env });
        router.get('/test/admin-only', authGuard, requireRole('ADMIN'), (_req, res) => {
          res.json({ ok: true });
        });
        router.get(
          '/test/resource/:ownerId',
          authGuard,
          requireOwnership((req) => req.params.ownerId),
          (_req, res) => {
            res.json({ ok: true });
          },
        );
      },
    });

    const passwordHash = await bcrypt.hash('Password123!', 10);
    const customer = await prisma.user.create({
      data: { name: 'Cust', email: 'cust@example.com', passwordHash, role: 'CUSTOMER' },
    });
    const otherCustomer = await prisma.user.create({
      data: { name: 'Other', email: 'other@example.com', passwordHash, role: 'CUSTOMER' },
    });
    const admin = await prisma.user.create({
      data: { name: 'Admin', email: 'admin@example.com', passwordHash, role: 'ADMIN' },
    });

    const csrfRes = await request(gatedApp).get('/api/auth/csrf');
    const csrfCookie = extractCookies(csrfRes.headers['set-cookie']).csrf_token;
    const csrfToken = csrfRes.body.csrfToken;

    const custLogin = await request(gatedApp)
      .post('/api/auth/login')
      .set('Cookie', `csrf_token=${csrfCookie}`)
      .set('X-CSRF-Token', csrfToken)
      .send({ email: 'cust@example.com', password: 'Password123!' });
    const custCookie = extractCookies(custLogin.headers['set-cookie']).access_token;

    const adminLogin = await request(gatedApp)
      .post('/api/auth/admin/login')
      .set('Cookie', `csrf_token=${csrfCookie}`)
      .set('X-CSRF-Token', csrfToken)
      .send({ email: 'admin@example.com', password: 'Password123!' });
    const adminCookie = extractCookies(adminLogin.headers['set-cookie']).access_token;

    // Unauthenticated -> 401
    expect((await request(gatedApp).get('/api/test/admin-only')).status).toBe(401);
    // Customer on Admin route -> 403
    expect(
      (await request(gatedApp).get('/api/test/admin-only').set('Cookie', `access_token=${custCookie}`)).status,
    ).toBe(403);
    // Admin on Admin route -> 200
    expect(
      (await request(gatedApp).get('/api/test/admin-only').set('Cookie', `access_token=${adminCookie}`)).status,
    ).toBe(200);

    // Ownership checks
    expect(
      (
        await request(gatedApp)
          .get(`/api/test/resource/${customer.id}`)
          .set('Cookie', `access_token=${custCookie}`)
      ).status,
    ).toBe(200);

    expect(
      (
        await request(gatedApp)
          .get(`/api/test/resource/${otherCustomer.id}`)
          .set('Cookie', `access_token=${custCookie}`)
      ).status,
    ).toBe(403);

    expect(
      (
        await request(gatedApp)
          .get(`/api/test/resource/${admin.id}`)
          .set('Cookie', `access_token=${custCookie}`)
      ).status,
    ).toBe(403);
  });
});
