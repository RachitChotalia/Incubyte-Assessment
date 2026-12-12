import { describe, expect, it } from 'vitest';
import { parseEnv } from '../../src/config/env.js';

const validBaseEnv = {
  DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/event_booking_dev?schema=public',
  JWT_SECRET: 'a'.repeat(32),
  CSRF_SECRET: 'b'.repeat(32),
  CORS_ORIGIN: 'http://localhost:5173',
  MASTER_ADMIN_EMAIL: 'Master@EventBook.local ',
  MASTER_ADMIN_PASSWORD: 'MasterSecretPassword@123',
};

describe('Backend environment validation (parseEnv)', () => {
  it('parses valid environment variables and applies sensible defaults', () => {
    const config = parseEnv(validBaseEnv);

    expect(config).toEqual({
      NODE_ENV: 'development',
      PORT: 5000,
      DATABASE_URL: validBaseEnv.DATABASE_URL,
      DIRECT_URL: validBaseEnv.DATABASE_URL,
      JWT_SECRET: validBaseEnv.JWT_SECRET,
      JWT_EXPIRES_IN: '2h',
      CSRF_SECRET: validBaseEnv.CSRF_SECRET,
      CORS_ORIGIN: validBaseEnv.CORS_ORIGIN,
      RATE_LIMIT_ENABLED: true,
      MASTER_ADMIN_EMAIL: 'master@eventbook.local',
      MASTER_ADMIN_PASSWORD: validBaseEnv.MASTER_ADMIN_PASSWORD,
    });
  });

  it('disables rate limiting by default when NODE_ENV is test unless explicitly enabled', () => {
    const config = parseEnv({
      ...validBaseEnv,
      NODE_ENV: 'test',
    });

    expect(config.NODE_ENV).toBe('test');
    expect(config.RATE_LIMIT_ENABLED).toBe(false);
  });

  it('allows explicit overrides for PORT, DIRECT_URL, JWT_EXPIRES_IN, and RATE_LIMIT_ENABLED', () => {
    const directUrl = 'postgresql://postgres:postgres@localhost:5432/direct_db';
    const config = parseEnv({
      ...validBaseEnv,
      NODE_ENV: 'test',
      PORT: '8080',
      DIRECT_URL: directUrl,
      JWT_EXPIRES_IN: '15m',
      RATE_LIMIT_ENABLED: 'true',
    });

    expect(config.PORT).toBe(8080);
    expect(config.DIRECT_URL).toBe(directUrl);
    expect(config.JWT_EXPIRES_IN).toBe('15m');
    expect(config.RATE_LIMIT_ENABLED).toBe(true);
  });

  it('rejects missing required secrets and URLs without leaking secret values', () => {
    expect(() => parseEnv({})).toThrow(/DATABASE_URL|JWT_SECRET|CSRF_SECRET|CORS_ORIGIN/);

    let missingJwtError = '';
    try {
      parseEnv({
        DATABASE_URL: validBaseEnv.DATABASE_URL,
        CSRF_SECRET: 'secret-csrf-value-must-never-leak-32ch',
        CORS_ORIGIN: validBaseEnv.CORS_ORIGIN,
      });
    } catch (err) {
      missingJwtError = err.message;
    }
    expect(missingJwtError).toMatch(/JWT_SECRET/);
    expect(missingJwtError).not.toContain('secret-csrf-value-must-never-leak-32ch');

    let missingCsrfError = '';
    try {
      parseEnv({
        DATABASE_URL: validBaseEnv.DATABASE_URL,
        JWT_SECRET: 'secret-jwt-value-must-never-leak-32ch!',
        CORS_ORIGIN: validBaseEnv.CORS_ORIGIN,
      });
    } catch (err) {
      missingCsrfError = err.message;
    }
    expect(missingCsrfError).toMatch(/CSRF_SECRET/);
    expect(missingCsrfError).not.toContain('secret-jwt-value-must-never-leak-32ch!');
  });

  it('rejects whitespace-only JWT_SECRET or CSRF_SECRET', () => {
    expect(() =>
      parseEnv({
        ...validBaseEnv,
        JWT_SECRET: ' '.repeat(40),
      }),
    ).toThrow(/JWT_SECRET/);

    expect(() =>
      parseEnv({
        ...validBaseEnv,
        CSRF_SECRET: ' '.repeat(40),
      }),
    ).toThrow(/CSRF_SECRET/);
  });

  it('rejects short JWT_SECRET or CSRF_SECRET (< 32 chars)', () => {
    expect(() =>
      parseEnv({
        ...validBaseEnv,
        JWT_SECRET: 'too-short-secret',
      }),
    ).toThrow(/JWT_SECRET/);

    expect(() =>
      parseEnv({
        ...validBaseEnv,
        CSRF_SECRET: 'short',
      }),
    ).toThrow(/CSRF_SECRET/);
  });

  it('rejects non-PostgreSQL DATABASE_URL and invalid PORT values', () => {
    expect(() =>
      parseEnv({
        ...validBaseEnv,
        DATABASE_URL: 'mysql://localhost:3306/db',
      }),
    ).toThrow(/DATABASE_URL/);

    expect(() =>
      parseEnv({
        ...validBaseEnv,
        PORT: 'not-a-number',
      }),
    ).toThrow(/PORT/);
  });

  it('validates MASTER_ADMIN_EMAIL and MASTER_ADMIN_PASSWORD without leaking password', () => {
    let missingMasterError = '';
    try {
      parseEnv({
        DATABASE_URL: validBaseEnv.DATABASE_URL,
        JWT_SECRET: validBaseEnv.JWT_SECRET,
        CSRF_SECRET: validBaseEnv.CSRF_SECRET,
        CORS_ORIGIN: validBaseEnv.CORS_ORIGIN,
        MASTER_ADMIN_EMAIL: 'master@example.com',
      });
    } catch (err) {
      missingMasterError = err.message;
    }
    expect(missingMasterError).toMatch(/MASTER_ADMIN_PASSWORD/);

    expect(() =>
      parseEnv({
        ...validBaseEnv,
        MASTER_ADMIN_EMAIL: 'not-an-email',
      }),
    ).toThrow(/MASTER_ADMIN_EMAIL/);

    let shortPasswordError = '';
    try {
      parseEnv({
        ...validBaseEnv,
        MASTER_ADMIN_PASSWORD: 'short',
      });
    } catch (err) {
      shortPasswordError = err.message;
    }
    expect(shortPasswordError).toMatch(/MASTER_ADMIN_PASSWORD/);
    expect(shortPasswordError).not.toContain('short');
  });
});
