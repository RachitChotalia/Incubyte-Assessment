import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { loadEnv } from '../../src/config/env.js';
import { disconnectPrisma } from '../../src/config/db.js';
import { createApp } from '../../src/app.js';

describe('Backend foundation, security headers, health, and error handling (Chapter 3)', () => {
  const env = loadEnv();
  const app = createApp({ env });

  afterAll(async () => {
    await disconnectPrisma();
  });

  it('GET /api/health returns 200 with connected status and helmet security headers', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      status: 'ok',
      database: 'connected',
    });
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  it('enforces CORS credentials allowlist for configured frontend origin and rejects untrusted origins', async () => {
    const allowedRes = await request(app)
      .get('/api/health')
      .set('Origin', env.CORS_ORIGIN);

    expect(allowedRes.headers['access-control-allow-origin']).toBe(env.CORS_ORIGIN);
    expect(allowedRes.headers['access-control-allow-credentials']).toBe('true');

    const blockedRes = await request(app)
      .get('/api/health')
      .set('Origin', 'https://evil.example.com');

    expect(blockedRes.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('GET /api/health returns 503 SERVICE_UNAVAILABLE when database check fails', async () => {
    const unhealthyApp = createApp({
      env,
      checkDbHealth: async () => {
        throw new Error('DB down');
      },
    });

    const res = await request(unhealthyApp).get('/api/health');

    expect(res.status).toBe(503);
    expect(res.body).toEqual({
      error: {
        code: 'SERVICE_UNAVAILABLE',
        message: 'Database unavailable',
      },
    });
  });

  it('returns 404 JSON error for unknown routes', async () => {
    const res = await request(app).get('/api/unknown-route');

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
    expect(res.body.error.message).toMatch(/not found/i);
  });

  it('returns 400 INVALID_JSON when request body contains malformed JSON', async () => {
    const res = await request(app)
      .post('/api/health')
      .set('Content-Type', 'application/json')
      .send('{"broken":');

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      error: {
        code: 'INVALID_JSON',
        message: 'Malformed JSON request body',
      },
    });
  });

  it('enforces API rate limit with 429 TOO_MANY_REQUESTS JSON when enabled', async () => {
    const limitedApp = createApp({
      env: { ...env, RATE_LIMIT_ENABLED: true },
      apiRateLimitMax: 2,
      checkDbHealth: async () => true,
    });

    const first = await request(limitedApp).get('/api/health');
    const second = await request(limitedApp).get('/api/health');
    const third = await request(limitedApp).get('/api/health');

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(third.status).toBe(429);
    expect(third.body).toEqual({
      error: {
        code: 'TOO_MANY_REQUESTS',
        message: 'Too many requests, please try again later.',
      },
    });
  });
});
