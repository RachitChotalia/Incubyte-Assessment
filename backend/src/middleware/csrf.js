import crypto from 'node:crypto';
import { ForbiddenError } from '../errors/AppError.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const HEX_64_REGEX = /^[a-f0-9]{64}$/i;

/**
 * Generate a cryptographically random token signed with HMAC-SHA256.
 * Format: <64-hex-nonce>.<64-hex-hmac>
 */
export function generateSignedCsrfToken(secret) {
  const nonce = crypto.randomBytes(32).toString('hex');
  const signature = crypto
    .createHmac('sha256', secret)
    .update(nonce)
    .digest('hex');
  return `${nonce}.${signature}`;
}

/**
 * Verify a signed CSRF token using constant-time comparison.
 */
export function verifySignedCsrfToken(token, secret) {
  if (typeof token !== 'string' || typeof secret !== 'string') {
    return false;
  }

  const parts = token.split('.');
  if (parts.length !== 2) {
    return false;
  }

  const [nonce, signature] = parts;
  if (!HEX_64_REGEX.test(nonce) || !HEX_64_REGEX.test(signature)) {
    return false;
  }

  const expectedSignature = crypto
    .createHmac('sha256', secret)
    .update(nonce)
    .digest('hex');

  const actualBuf = Buffer.from(signature, 'hex');
  const expectedBuf = Buffer.from(expectedSignature, 'hex');

  if (actualBuf.length !== expectedBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

function timingSafeStringEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') {
    return false;
  }
  const aBuf = Buffer.from(a, 'utf8');
  const bBuf = Buffer.from(b, 'utf8');
  if (aBuf.length !== bBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(aBuf, bBuf);
}

function verifyRequestOrigin(req, allowedOrigin) {
  const origin = req.get('origin');
  if (origin !== undefined) {
    return origin === allowedOrigin;
  }

  const referer = req.get('referer');
  if (referer !== undefined) {
    try {
      return new URL(referer).origin === allowedOrigin;
    } catch {
      return false;
    }
  }

  return true;
}

/**
 * Enforce Origin/Referer checks and HMAC-signed double-submit CSRF tokens
 * on all state-changing HTTP methods.
 */
export function createCsrfMiddleware(env) {
  return (req, _res, next) => {
    if (SAFE_METHODS.has(req.method)) {
      return next();
    }

    if (!verifyRequestOrigin(req, env.CORS_ORIGIN)) {
      return next(new ForbiddenError('Invalid request origin'));
    }

    const cookieToken = req.cookies?.csrf_token;
    const headerToken = req.get('x-csrf-token');

    if (
      !cookieToken ||
      !headerToken ||
      !timingSafeStringEqual(cookieToken, headerToken) ||
      !verifySignedCsrfToken(cookieToken, env.CSRF_SECRET)
    ) {
      return next(new ForbiddenError('Invalid or missing CSRF token'));
    }

    return next();
  };
}
