import { describe, expect, it, vi } from 'vitest';
import { createApiClient, normalizeApiError } from '../../src/lib/apiClient.js';

describe('Axios apiClient (CSRF & 401 handling)', () => {
  it('configures withCredentials=true and baseURL=/api by default', () => {
    const client = createApiClient();
    expect(client.defaults.withCredentials).toBe(true);
    expect(client.defaults.baseURL).toBe('/api');
  });

  it('automatically fetches CSRF token once for mutating requests and caches rotated tokens from responses', async () => {
    const requests = [];
    const adapter = vi.fn(async (config) => {
      requests.push({
        method: config.method?.toUpperCase(),
        url: config.url,
        csrfHeader: config.headers?.['X-CSRF-Token'],
      });

      if (config.url === '/auth/csrf') {
        return {
          status: 200,
          data: { csrfToken: 'signed-csrf-1' },
          headers: {},
          config,
        };
      }

      if (config.url === '/auth/login') {
        return {
          status: 200,
          data: { user: { id: 'u1' }, csrfToken: 'signed-csrf-rotated' },
          headers: {},
          config,
        };
      }

      return {
        status: 200,
        data: { ok: true },
        headers: {},
        config,
      };
    });

    const client = createApiClient({ adapter });

    // Safe GET does not trigger /auth/csrf
    await client.get('/events');
    expect(requests.map((r) => r.url)).toEqual(['/events']);

    // Mutating POST triggers /auth/csrf first, attaches X-CSRF-Token, and updates from response
    await client.post('/auth/login', { email: 'a@b.com', password: 'pw' });
    expect(requests[1]).toEqual({ method: 'GET', url: '/auth/csrf', csrfHeader: undefined });
    expect(requests[2]).toEqual({
      method: 'POST',
      url: '/auth/login',
      csrfHeader: 'signed-csrf-1',
    });

    // Subsequent POST uses the rotated token without re-calling /auth/csrf
    await client.post('/events/1/book', { tickets: 2 });
    expect(requests[3]).toEqual({
      method: 'POST',
      url: '/events/1/book',
      csrfHeader: 'signed-csrf-rotated',
    });
  });

  it('deduplicates concurrent CSRF fetches when parallel mutations start with no cached token', async () => {
    let csrfCalls = 0;
    const adapter = vi.fn(async (config) => {
      if (config.url === '/auth/csrf') {
        csrfCalls += 1;
        return { status: 200, data: { csrfToken: 'shared-csrf' }, headers: {}, config };
      }
      return { status: 200, data: { ok: true }, headers: {}, config };
    });

    const client = createApiClient({ adapter });

    await Promise.all([
      client.post('/events/1/book', { tickets: 1 }),
      client.post('/events/2/book', { tickets: 1 }),
    ]);

    expect(csrfCalls).toBe(1);
  });

  it('invokes onUnauthorized for protected endpoints but skips /auth/me, /auth/login, and /auth/register', async () => {
    const onUnauthorized = vi.fn();
    const adapter = vi.fn(async (config) => {
      const error = new Error('Unauthorized');
      error.isAxiosError = true;
      error.config = config;
      error.response = {
        status: 401,
        data: { error: { code: 'UNAUTHORIZED', message: 'Authentication required' } },
      };
      throw error;
    });

    const client = createApiClient({ adapter, onUnauthorized });
    client.setCsrfToken('already-set');

    await expect(client.get('/auth/me')).rejects.toThrow();
    await expect(client.post('/auth/login', {})).rejects.toThrow();
    await expect(client.post('/auth/register', {})).rejects.toThrow();
    expect(onUnauthorized).not.toHaveBeenCalled();

    await expect(client.get('/bookings/me')).rejects.toThrow();
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it('normalizes backend error responses and network fallback errors cleanly', () => {
    expect(
      normalizeApiError({
        response: {
          status: 409,
          data: {
            error: {
              code: 'CONFLICT',
              message: 'Not enough seats available',
              details: [{ field: 'tickets', message: 'Exceeds capacity' }],
            },
          },
        },
      }),
    ).toEqual({
      status: 409,
      code: 'CONFLICT',
      message: 'Not enough seats available',
      details: [{ field: 'tickets', message: 'Exceeds capacity' }],
    });

    expect(normalizeApiError(new Error('Network Error'))).toEqual({
      status: 0,
      code: 'NETWORK_ERROR',
      message: 'Unable to reach server. Please check your connection.',
      details: undefined,
    });

    expect(
      normalizeApiError({
        message: 'Gateway Timeout',
        response: { status: 504 },
      }),
    ).toEqual({
      status: 504,
      code: 'HTTP_ERROR',
      message: 'Gateway Timeout',
      details: undefined,
    });

    const client = createApiClient();
    client.setCsrfToken('abc');
    expect(client.getCsrfToken()).toBe('abc');
    client.clearCsrfToken();
    expect(client.getCsrfToken()).toBeNull();
  });
});
