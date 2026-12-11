import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { disconnectPrisma, getPrismaClient } from '../../src/config/db.js';
import { loadEnv } from '../../src/config/env.js';
import { extractCookies, fetchCsrf } from '../helpers/authHelper.js';
import { resetTestDatabase } from '../helpers/testDb.js';

describe('Extended Auth Security Pass (Chapter 4)', () => {
  const env = loadEnv();
  const prisma = getPrismaClient();
  const app = createApp({ env });

  beforeEach(async () => {
    await resetTestDatabase(prisma);
  });

  afterAll(async () => {
    await disconnectPrisma();
  });

  it('handles concurrent duplicate registrations with normalized emails cleanly (one 201, one 409)', async () => {
    const agent1 = request.agent(app);
    const agent2 = request.agent(app);
    const [csrf1, csrf2] = await Promise.all([fetchCsrf(agent1), fetchCsrf(agent2)]);

    const [res1, res2] = await Promise.all([
      agent1
        .post('/api/auth/register')
        .set('X-CSRF-Token', csrf1)
        .send({
          name: 'Race One',
          email: '  Concurrent.User@Example.COM ',
          password: 'Password123!',
        }),
      agent2
        .post('/api/auth/register')
        .set('X-CSRF-Token', csrf2)
        .send({
          name: 'Race Two',
          email: 'concurrent.user@example.com',
          password: 'Password123!',
        }),
    ]);

    const statuses = [res1.status, res2.status].sort();
    expect(statuses).toEqual([201, 409]);

    const conflictRes = res1.status === 409 ? res1 : res2;
    expect(conflictRes.body.error.code).toBe('CONFLICT');

    const dbUsers = await prisma.user.findMany();
    expect(dbUsers).toHaveLength(1);
    expect(dbUsers[0].email).toBe('concurrent.user@example.com');

    // Login succeeds with whitespace and mixed case normalization
    const loginCsrf = await fetchCsrf(agent1);
    const loginRes = await agent1
      .post('/api/auth/login')
      .set('X-CSRF-Token', loginCsrf)
      .send({
        email: '  CONCURRENT.USER@example.com ',
        password: 'Password123!',
      });
    expect(loginRes.status).toBe(200);
  });

  it('uses per-user salted bcrypt hashes and never leaks passwordHash or tokenVersion', async () => {
    const a1 = request.agent(app);
    const a2 = request.agent(app);
    const [c1, c2] = await Promise.all([fetchCsrf(a1), fetchCsrf(a2)]);

    const r1 = await a1
      .post('/api/auth/register')
      .set('X-CSRF-Token', c1)
      .send({ name: 'User One', email: 'u1@example.com', password: 'SharedPassword123!' });
    const r2 = await a2
      .post('/api/auth/register')
      .set('X-CSRF-Token', c2)
      .send({ name: 'User Two', email: 'u2@example.com', password: 'SharedPassword123!' });

    const [u1Db, u2Db] = await Promise.all([
      prisma.user.findUnique({ where: { email: 'u1@example.com' } }),
      prisma.user.findUnique({ where: { email: 'u2@example.com' } }),
    ]);

    expect(u1Db.passwordHash).toMatch(/^\$2[ab]\$10\$/);
    expect(u2Db.passwordHash).toMatch(/^\$2[ab]\$10\$/);
    expect(u1Db.passwordHash).not.toBe(u2Db.passwordHash);

    for (const payload of [r1.body.user, r2.body.user]) {
      expect(Object.keys(payload).sort()).toEqual(['createdAt', 'email', 'id', 'name', 'role']);
    }

    const meRes = await a1.get('/api/auth/me');
    expect(Object.keys(meRes.body.user).sort()).toEqual(['createdAt', 'email', 'id', 'name', 'role']);

    // Submitting raw bcrypt hash as password must fail
    const rawHashLogin = await a1
      .post('/api/auth/login')
      .set('X-CSRF-Token', meRes.body.csrfToken)
      .send({ email: 'u1@example.com', password: u1Db.passwordHash });
    expect(rawHashLogin.status).toBe(401);
  });

  it('rejects JWTs for deleted users and malformed claims signed with valid JWT_SECRET', async () => {
    const agent = request.agent(app);
    const csrf1 = await fetchCsrf(agent);

    const regRes = await agent
      .post('/api/auth/register')
      .set('X-CSRF-Token', csrf1)
      .send({ name: 'Temp User', email: 'deleted@example.com', password: 'Password123!' });
    const userId = regRes.body.user.id;
    const cookies = extractCookies(regRes.headers['set-cookie']);

    // Malformed claims signed with the real server JWT_SECRET
    const nonUuidSubToken = jwt.sign(
      { sub: 'not-a-uuid', role: 'ADMIN', tokenVersion: 1 },
      env.JWT_SECRET,
      { algorithm: 'HS256', expiresIn: '1h' },
    );
    const nonUuidRes = await request(app)
      .get('/api/auth/me')
      .set('Cookie', `access_token=${nonUuidSubToken}`);
    expect(nonUuidRes.status).toBe(401);
    expect(nonUuidRes.body.error.code).toBe('UNAUTHORIZED');

    // Delete user from PostgreSQL while JWT is still unexpired
    await prisma.user.delete({ where: { id: userId } });

    const meDeleted = await agent.get('/api/auth/me');
    expect(meDeleted.status).toBe(401);

    const logoutDeleted = await request(app)
      .post('/api/auth/logout')
      .set('Cookie', `access_token=${cookies.access_token}; csrf_token=${cookies.csrf_token}`)
      .set('X-CSRF-Token', regRes.body.csrfToken);
    expect(logoutDeleted.status).toBe(401);
  });

  it('sanitizes database failures during register, login, /me, and /logout without clearing cookies on logout DB failure', async () => {
    const dbFailureMsg = 'ECONNREFUSED postgres://admin:supersecret@10.0.0.1:5432/prod';
    const failingUsersRepo = {
      findAuthByEmail: async () => {
        throw new Error(dbFailureMsg);
      },
      findAuthById: async () => ({
        id: '11111111-1111-4111-8111-111111111111',
        name: 'User',
        email: 'user@example.com',
        role: 'CUSTOMER',
        tokenVersion: 1,
        createdAt: new Date(),
      }),
      createCustomer: async () => {
        throw new Error(dbFailureMsg);
      },
      incrementTokenVersion: async () => {
        throw new Error(dbFailureMsg);
      },
    };

    const failingApp = createApp({
      env,
      usersRepository: failingUsersRepo,
    });

    const csrfRes = await request(failingApp).get('/api/auth/csrf');
    const csrfCookie = extractCookies(csrfRes.headers['set-cookie']).csrf_token;
    const csrfToken = csrfRes.body.csrfToken;

    const regFail = await request(failingApp)
      .post('/api/auth/register')
      .set('Cookie', `csrf_token=${csrfCookie}`)
      .set('X-CSRF-Token', csrfToken)
      .send({ name: 'Fail', email: 'fail@example.com', password: 'Password123!' });
    expect(regFail.status).toBe(500);
    expect(regFail.body).toEqual({ error: { code: 'INTERNAL_ERROR', message: 'Internal server error' } });
    expect(JSON.stringify(regFail.body)).not.toContain('supersecret');

    const loginFail = await request(failingApp)
      .post('/api/auth/login')
      .set('Cookie', `csrf_token=${csrfCookie}`)
      .set('X-CSRF-Token', csrfToken)
      .send({ email: 'fail@example.com', password: 'Password123!' });
    expect(loginFail.status).toBe(500);
    expect(loginFail.headers['set-cookie']).toBeUndefined();
    expect(JSON.stringify(loginFail.body)).not.toContain('supersecret');

    // Valid token while incrementTokenVersion fails on logout -> must fail 500 without clearing cookies
    const validJwt = jwt.sign(
      { sub: '11111111-1111-4111-8111-111111111111', role: 'CUSTOMER', tokenVersion: 1 },
      env.JWT_SECRET,
      { algorithm: 'HS256', expiresIn: '1h' },
    );

    const logoutFail = await request(failingApp)
      .post('/api/auth/logout')
      .set('Cookie', `access_token=${validJwt}; csrf_token=${csrfCookie}`)
      .set('X-CSRF-Token', csrfToken);
    expect(logoutFail.status).toBe(500);
    expect(logoutFail.headers['set-cookie']).toBeUndefined();

    // Failing findAuthById inside authenticate on /me -> 500 without leaking DB details
    failingUsersRepo.findAuthById = async () => {
      throw new Error(dbFailureMsg);
    };
    const meFail = await request(failingApp)
      .get('/api/auth/me')
      .set('Cookie', `access_token=${validJwt}`);
    expect(meFail.status).toBe(500);
    expect(JSON.stringify(meFail.body)).not.toContain('supersecret');
  });

  it('invalidates all prior sessions across multiple logins, allows fresh login, and keeps old tokens revoked afterward', async () => {
    const regAgent = request.agent(app);
    const regCsrf = await fetchCsrf(regAgent);
    await regAgent
      .post('/api/auth/register')
      .set('X-CSRF-Token', regCsrf)
      .send({ name: 'Multi', email: 'multi@example.com', password: 'Password123!' });

    const loginSession = async () => {
      const a = request.agent(app);
      const c = await fetchCsrf(a);
      const res = await a
        .post('/api/auth/login')
        .set('X-CSRF-Token', c)
        .send({ email: 'multi@example.com', password: 'Password123!' });
      return {
        agent: a,
        csrfToken: res.body.csrfToken,
        accessToken: extractCookies(res.headers['set-cookie']).access_token,
      };
    };

    const s1 = await loginSession();
    const s2 = await loginSession();
    const s3 = await loginSession();

    expect((await s1.agent.get('/api/auth/me')).status).toBe(200);
    expect((await s2.agent.get('/api/auth/me')).status).toBe(200);
    expect((await s3.agent.get('/api/auth/me')).status).toBe(200);

    // Logout from s1 -> revokes s1, s2, s3
    expect(
      (await s1.agent.post('/api/auth/logout').set('X-CSRF-Token', s1.csrfToken)).status,
    ).toBe(200);

    for (const oldToken of [s1.accessToken, s2.accessToken, s3.accessToken]) {
      const checkOld = await request(app)
        .get('/api/auth/me')
        .set('Cookie', `access_token=${oldToken}`);
      expect(checkOld.status).toBe(401);
    }

    // Fresh login succeeds
    const s4 = await loginSession();
    expect((await s4.agent.get('/api/auth/me')).status).toBe(200);

    // Old tokens remain permanently invalid even after fresh login
    for (const oldToken of [s1.accessToken, s2.accessToken, s3.accessToken]) {
      const checkOldAgain = await request(app)
        .get('/api/auth/me')
        .set('Cookie', `access_token=${oldToken}`);
      expect(checkOldAgain.status).toBe(401);
    }

    // Second logout revokes s4 cleanly
    expect(
      (await s4.agent.post('/api/auth/logout').set('X-CSRF-Token', s4.csrfToken)).status,
    ).toBe(200);
    expect((await s4.agent.get('/api/auth/me')).status).toBe(401);
  });

  it('prevents HTTP caching on /api/auth/csrf and /api/auth/me and enforces strict CORS preflight and prod cookies', async () => {
    const prodApp = createApp({ env: { ...env, NODE_ENV: 'production' } });

    const csrfRes = await request(prodApp).get('/api/auth/csrf');
    expect(csrfRes.status).toBe(200);
    expect(csrfRes.headers['cache-control']).toContain('no-store');
    expect(csrfRes.headers['pragma']).toBe('no-cache');

    const csrfCookieHeader = csrfRes.headers['set-cookie'].find((c) => c.startsWith('csrf_token='));
    expect(csrfCookieHeader).toContain('HttpOnly');
    expect(csrfCookieHeader).toContain('Secure');
    expect(csrfCookieHeader).toContain('SameSite=Lax');

    const csrfCookie = extractCookies(csrfRes.headers['set-cookie']).csrf_token;
    const regRes = await request(prodApp)
      .post('/api/auth/register')
      .set('Cookie', `csrf_token=${csrfCookie}`)
      .set('X-CSRF-Token', csrfRes.body.csrfToken)
      .send({ name: 'Prod User', email: 'prod@example.com', password: 'Password123!' });

    expect(regRes.status).toBe(201);
    const prodCookies = extractCookies(regRes.headers['set-cookie']);
    const prodAccessHeader = regRes.headers['set-cookie'].find((c) => c.startsWith('access_token='));
    expect(prodAccessHeader).toContain('HttpOnly');
    expect(prodAccessHeader).toContain('Secure');
    expect(prodAccessHeader).toContain('SameSite=Lax');
    expect(prodAccessHeader).toContain('Max-Age=7200');

    const meRes = await request(prodApp)
      .get('/api/auth/me')
      .set('Cookie', `access_token=${prodCookies.access_token}; csrf_token=${prodCookies.csrf_token}`);
    expect(meRes.status).toBe(200);
    expect(meRes.headers['cache-control']).toContain('no-store');
    expect(meRes.headers['pragma']).toBe('no-cache');

    // CORS preflight checks
    const preflightAllowed = await request(prodApp)
      .options('/api/auth/login')
      .set('Origin', env.CORS_ORIGIN)
      .set('Access-Control-Request-Method', 'POST');
    expect(preflightAllowed.status).toBe(204);
    expect(preflightAllowed.headers['access-control-allow-origin']).toBe(env.CORS_ORIGIN);
    expect(preflightAllowed.headers['access-control-allow-credentials']).toBe('true');

    const preflightBlocked = await request(prodApp)
      .options('/api/auth/login')
      .set('Origin', 'https://evil.example.com')
      .set('Access-Control-Request-Method', 'POST');
    expect(preflightBlocked.headers['access-control-allow-origin']).toBeUndefined();
    expect(preflightBlocked.headers['access-control-allow-credentials']).toBeUndefined();

    // Production logout clears cookies with Secure + HttpOnly flags
    const logoutRes = await request(prodApp)
      .post('/api/auth/logout')
      .set('Cookie', `access_token=${prodCookies.access_token}; csrf_token=${meRes.body.csrfToken}`)
      .set('X-CSRF-Token', meRes.body.csrfToken);
    expect(logoutRes.status).toBe(200);
    const clearedAccess = logoutRes.headers['set-cookie'].find((c) => c.startsWith('access_token='));
    expect(clearedAccess).toContain('HttpOnly');
    expect(clearedAccess).toContain('Secure');
    expect(clearedAccess).toContain('Expires=Thu, 01 Jan 1970');
  });
});
