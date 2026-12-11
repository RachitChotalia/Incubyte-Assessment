import jwt from 'jsonwebtoken';
import { describe, expect, it, vi } from 'vitest';
import { ForbiddenError, UnauthorizedError } from '../../src/errors/AppError.js';
import { createAuthenticateMiddleware } from '../../src/middleware/authenticate.js';
import { requireOwnership, requireRole } from '../../src/middleware/authorize.js';

const JWT_SECRET = 'j'.repeat(32);

describe('Authentication & Authorization middleware', () => {
  it('rejects missing cookie, Authorization-header-only requests, wrong secret, alg=none, and expired tokens', async () => {
    const userRepo = { findAuthById: vi.fn() };
    const authenticate = createAuthenticateMiddleware({
      env: { JWT_SECRET },
      usersRepository: userRepo,
    });

    const userId = '11111111-1111-4111-8111-111111111111';
    const validToken = jwt.sign(
      { sub: userId, role: 'CUSTOMER', tokenVersion: 1 },
      JWT_SECRET,
      { algorithm: 'HS256', expiresIn: '1h' },
    );
    const wrongSecretToken = jwt.sign(
      { sub: userId, role: 'CUSTOMER', tokenVersion: 1 },
      'x'.repeat(32),
      { algorithm: 'HS256', expiresIn: '1h' },
    );
    const expiredToken = jwt.sign(
      { sub: userId, role: 'CUSTOMER', tokenVersion: 1 },
      JWT_SECRET,
      { algorithm: 'HS256', expiresIn: '-10s' },
    );
    const headerPayload = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
    const bodyPayload = Buffer.from(JSON.stringify({ sub: userId, role: 'ADMIN', tokenVersion: 1 })).toString('base64url');
    const algNoneToken = `${headerPayload}.${bodyPayload}.`;

    const cases = [
      { cookies: {}, headers: {} },
      { cookies: {}, headers: { authorization: `Bearer ${validToken}` } },
      { cookies: { access_token: wrongSecretToken }, headers: {} },
      { cookies: { access_token: expiredToken }, headers: {} },
      { cookies: { access_token: algNoneToken }, headers: {} },
      { cookies: { access_token: 'not.a.jwt' }, headers: {} },
    ];

    for (const req of cases) {
      const next = vi.fn();
      await authenticate(req, {}, next);
      expect(next.mock.calls[0][0]).toBeInstanceOf(UnauthorizedError);
    }
    expect(userRepo.findAuthById).not.toHaveBeenCalled();
  });

  it('rejects malformed JWT claims (missing sub, non-UUID sub, non-integer/non-positive tokenVersion) without querying DB', async () => {
    const userRepo = { findAuthById: vi.fn() };
    const authenticate = createAuthenticateMiddleware({
      env: { JWT_SECRET },
      usersRepository: userRepo,
    });

    const malformedPayloads = [
      { role: 'ADMIN', tokenVersion: 1 },
      { sub: 'not-a-uuid', role: 'CUSTOMER', tokenVersion: 1 },
      { sub: 12345, role: 'CUSTOMER', tokenVersion: 1 },
      { sub: '11111111-1111-4111-8111-111111111111', tokenVersion: '1' },
      { sub: '11111111-1111-4111-8111-111111111111', tokenVersion: 1.5 },
      { sub: '11111111-1111-4111-8111-111111111111', tokenVersion: 0 },
      { sub: '11111111-1111-4111-8111-111111111111', tokenVersion: Number.NaN },
    ];

    for (const payload of malformedPayloads) {
      const token = jwt.sign(payload, JWT_SECRET, { algorithm: 'HS256', expiresIn: '1h' });
      const next = vi.fn();
      await authenticate({ cookies: { access_token: token } }, {}, next);
      expect(next.mock.calls[0][0]).toBeInstanceOf(UnauthorizedError);
    }

    expect(userRepo.findAuthById).not.toHaveBeenCalled();
  });

  it('rejects tokens whose tokenVersion does not match the database user', async () => {
    const userId = '11111111-1111-4111-8111-111111111111';
    const staleToken = jwt.sign(
      { sub: userId, role: 'CUSTOMER', tokenVersion: 1 },
      JWT_SECRET,
      { algorithm: 'HS256', expiresIn: '1h' },
    );
    const userRepo = {
      findAuthById: vi.fn().mockResolvedValue({
        id: userId,
        name: 'Alice',
        email: 'alice@example.com',
        role: 'CUSTOMER',
        tokenVersion: 2,
      }),
    };
    const authenticate = createAuthenticateMiddleware({
      env: { JWT_SECRET },
      usersRepository: userRepo,
    });

    const next = vi.fn();
    await authenticate({ cookies: { access_token: staleToken } }, {}, next);

    expect(next.mock.calls[0][0]).toBeInstanceOf(UnauthorizedError);
  });

  it('attaches sanitized DB user (not JWT role claim) when tokenVersion matches', async () => {
    const userId = '11111111-1111-4111-8111-111111111111';
    const token = jwt.sign(
      { sub: userId, role: 'ADMIN', tokenVersion: 3 },
      JWT_SECRET,
      { algorithm: 'HS256', expiresIn: '1h' },
    );
    const dbUser = {
      id: userId,
      name: 'Alice',
      email: 'alice@example.com',
      role: 'CUSTOMER',
      tokenVersion: 3,
    };
    const authenticate = createAuthenticateMiddleware({
      env: { JWT_SECRET },
      usersRepository: { findAuthById: vi.fn().mockResolvedValue(dbUser) },
    });

    const req = { cookies: { access_token: token } };
    const next = vi.fn();
    await authenticate(req, {}, next);

    expect(next).toHaveBeenCalledWith();
    expect(req.user.role).toBe('CUSTOMER');
    expect(req.user.passwordHash).toBeUndefined();
  });

  it('enforces requireRole and requireOwnership strictly', async () => {
    const adminGuard = requireRole('ADMIN');

    const unauthNext = vi.fn();
    adminGuard({}, {}, unauthNext);
    expect(unauthNext.mock.calls[0][0]).toBeInstanceOf(UnauthorizedError);

    const customerNext = vi.fn();
    adminGuard({ user: { id: 'u1', role: 'CUSTOMER' } }, {}, customerNext);
    expect(customerNext.mock.calls[0][0]).toBeInstanceOf(ForbiddenError);

    const adminNext = vi.fn();
    adminGuard({ user: { id: 'u2', role: 'ADMIN' } }, {}, adminNext);
    expect(adminNext).toHaveBeenCalledWith();

    const ownerGuard = requireOwnership((req) => req.resourceOwnerId);
    const wrongOwnerNext = vi.fn();
    await ownerGuard(
      { user: { id: 'u1', role: 'CUSTOMER' }, resourceOwnerId: 'u2' },
      {},
      wrongOwnerNext,
    );
    expect(wrongOwnerNext.mock.calls[0][0]).toBeInstanceOf(ForbiddenError);

    const validOwnerNext = vi.fn();
    await ownerGuard(
      { user: { id: 'u1', role: 'CUSTOMER' }, resourceOwnerId: 'u1' },
      {},
      validOwnerNext,
    );
    expect(validOwnerNext).toHaveBeenCalledWith();
  });
});
