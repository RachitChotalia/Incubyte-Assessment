import { describe, expect, it } from 'vitest';
import { createAppQueryClient, queryKeys } from '../../src/lib/queryClient.js';

describe('TanStack Query configuration & queryKeys', () => {
  it('generates deterministic query keys for auth, events, and bookings', () => {
    expect(queryKeys.auth.me).toEqual(['auth', 'me']);
    expect(queryKeys.events.all).toEqual(['events']);
    expect(queryKeys.events.list({ includePast: false })).toEqual([
      'events',
      'list',
      { includePast: false },
    ]);
    expect(queryKeys.events.search({ category: 'concert' })).toEqual([
      'events',
      'search',
      { category: 'concert' },
    ]);
    expect(queryKeys.events.detail('evt-1')).toEqual(['events', 'detail', 'evt-1']);
    expect(queryKeys.bookings.me).toEqual(['bookings', 'me']);
  });

  it('does not retry 4xx client errors in default retry policy', () => {
    const client = createAppQueryClient();
    const retryFn = client.getDefaultOptions().queries.retry;

    expect(retryFn(0, { response: { status: 401 } })).toBe(false);
    expect(retryFn(0, { response: { status: 404 } })).toBe(false);
    expect(retryFn(0, { response: { status: 409 } })).toBe(false);
    expect(retryFn(0, { response: { status: 503 } })).toBe(true);
    expect(retryFn(1, { response: { status: 503 } })).toBe(false);
  });
});
