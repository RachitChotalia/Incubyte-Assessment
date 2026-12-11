import { describe, expect, it, vi } from 'vitest';
import { ForbiddenError } from '../../src/errors/AppError.js';
import {
  createCsrfMiddleware,
  generateSignedCsrfToken,
  verifySignedCsrfToken,
} from '../../src/middleware/csrf.js';

const CSRF_SECRET = 'c'.repeat(32);
const CORS_ORIGIN = 'http://localhost:5173';

function createReq({
  method = 'POST',
  cookies = {},
  headers = {},
} = {}) {
  const normalizedHeaders = Object.fromEntries(
    Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]),
  );
  return {
    method,
    cookies,
    get(name) {
      return normalizedHeaders[name.toLowerCase()];
    },
  };
}

describe('Signed double-submit CSRF token & middleware', () => {
  it('generates cryptographically random signed tokens and verifies valid signatures', () => {
    const t1 = generateSignedCsrfToken(CSRF_SECRET);
    const t2 = generateSignedCsrfToken(CSRF_SECRET);

    expect(t1).not.toBe(t2);
    expect(t1).toMatch(/^[a-f0-9]{64}\.[a-f0-9]{64}$/);
    expect(verifySignedCsrfToken(t1, CSRF_SECRET)).toBe(true);
  });

  it('rejects tampered, unsigned, malformed, or wrong-secret CSRF tokens', () => {
    const valid = generateSignedCsrfToken(CSRF_SECRET);
    const [nonce, sig] = valid.split('.');
    const flippedSig = `${sig.slice(0, -1)}${sig.endsWith('0') ? '1' : '0'}`;

    expect(verifySignedCsrfToken(`${nonce}.${flippedSig}`, CSRF_SECRET)).toBe(false);
    expect(verifySignedCsrfToken(valid, 'd'.repeat(32))).toBe(false);
    expect(verifySignedCsrfToken('plain-unsigned-token', CSRF_SECRET)).toBe(false);
    expect(verifySignedCsrfToken(`${nonce}.${'a'.repeat(64)}`, CSRF_SECRET)).toBe(false);
    expect(verifySignedCsrfToken(`${nonce}.${sig}.extra`, CSRF_SECRET)).toBe(false);
    expect(verifySignedCsrfToken(`${'g'.repeat(64)}.${'f'.repeat(64)}`, CSRF_SECRET)).toBe(false);
    expect(verifySignedCsrfToken('', CSRF_SECRET)).toBe(false);
    expect(verifySignedCsrfToken(null, CSRF_SECRET)).toBe(false);
  });

  it('allows safe methods (GET, HEAD, OPTIONS) without CSRF headers', () => {
    const middleware = createCsrfMiddleware({
      CSRF_SECRET,
      CORS_ORIGIN,
    });

    for (const method of ['GET', 'HEAD', 'OPTIONS']) {
      const next = vi.fn();
      middleware(createReq({ method }), {}, next);
      expect(next).toHaveBeenCalledWith();
    }
  });

  it('allows mutating requests when signed cookie and X-CSRF-Token header match and origin is trusted', () => {
    const middleware = createCsrfMiddleware({
      CSRF_SECRET,
      CORS_ORIGIN,
    });
    const token = generateSignedCsrfToken(CSRF_SECRET);
    const next = vi.fn();

    middleware(
      createReq({
        method: 'POST',
        cookies: { csrf_token: token },
        headers: {
          'x-csrf-token': token,
          origin: CORS_ORIGIN,
        },
      }),
      {},
      next,
    );

    expect(next).toHaveBeenCalledWith();
  });

  it('rejects mutating requests when cookie/header mismatch, signature invalid, or unsigned tokens match', () => {
    const middleware = createCsrfMiddleware({
      CSRF_SECRET,
      CORS_ORIGIN,
    });
    const valid = generateSignedCsrfToken(CSRF_SECRET);
    const otherValid = generateSignedCsrfToken(CSRF_SECRET);

    const invalidCases = [
      // Missing both
      createReq({ method: 'POST' }),
      // Missing header
      createReq({ method: 'POST', cookies: { csrf_token: valid } }),
      // Missing cookie
      createReq({ method: 'POST', headers: { 'x-csrf-token': valid } }),
      // Mismatched signed tokens
      createReq({
        method: 'POST',
        cookies: { csrf_token: valid },
        headers: { 'x-csrf-token': otherValid },
      }),
      // Matching unsigned tokens (cookie-tossing attack simulation)
      createReq({
        method: 'POST',
        cookies: { csrf_token: 'attacker-injected-value' },
        headers: { 'x-csrf-token': 'attacker-injected-value' },
      }),
    ];

    for (const req of invalidCases) {
      const next = vi.fn();
      middleware(req, {}, next);
      const err = next.mock.calls[0][0];
      expect(err).toBeInstanceOf(ForbiddenError);
      expect(err.statusCode).toBe(403);
    }
  });

  it('rejects mutating requests from untrusted Origin or Referer headers', () => {
    const middleware = createCsrfMiddleware({
      CSRF_SECRET,
      CORS_ORIGIN,
    });
    const token = generateSignedCsrfToken(CSRF_SECRET);

    const badOriginNext = vi.fn();
    middleware(
      createReq({
        method: 'POST',
        cookies: { csrf_token: token },
        headers: { 'x-csrf-token': token, origin: 'https://evil.example.com' },
      }),
      {},
      badOriginNext,
    );
    expect(badOriginNext.mock.calls[0][0]).toBeInstanceOf(ForbiddenError);

    const badRefererNext = vi.fn();
    middleware(
      createReq({
        method: 'DELETE',
        cookies: { csrf_token: token },
        headers: { 'x-csrf-token': token, referer: 'https://evil.example.com/phish' },
      }),
      {},
      badRefererNext,
    );
    expect(badRefererNext.mock.calls[0][0]).toBeInstanceOf(ForbiddenError);

    const edgeOrigins = [
      { origin: '' },
      { origin: 'null' },
      { origin: 'http://localhost:5173.evil.com' },
      { origin: 'https://localhost:5173' },
      { origin: 'http://localhost:5173/' },
      { referer: 'not-a-valid-url' },
      { referer: 'https://evil.example.com/?next=http://localhost:5173' },
    ];

    for (const headers of edgeOrigins) {
      const edgeNext = vi.fn();
      middleware(
        createReq({
          method: 'POST',
          cookies: { csrf_token: token },
          headers: { 'x-csrf-token': token, ...headers },
        }),
        {},
        edgeNext,
      );
      expect(edgeNext.mock.calls[0][0]).toBeInstanceOf(ForbiddenError);
    }

    const trustedRefererNext = vi.fn();
    middleware(
      createReq({
        method: 'POST',
        cookies: { csrf_token: token },
        headers: { 'x-csrf-token': token, referer: 'http://localhost:5173/login' },
      }),
      {},
      trustedRefererNext,
    );
    expect(trustedRefererNext).toHaveBeenCalledWith();
  });
});
