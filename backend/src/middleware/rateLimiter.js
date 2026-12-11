import rateLimit from 'express-rate-limit';

function createJsonRateLimitHandler() {
  return (_req, res) => {
    res.status(429).json({
      error: {
        code: 'TOO_MANY_REQUESTS',
        message: 'Too many requests, please try again later.',
      },
    });
  };
}

/**
 * Create API and auth rate limiters respecting config.RATE_LIMIT_ENABLED.
 */
export function createRateLimiters(env, overrides = {}) {
  const skip = () => !env.RATE_LIMIT_ENABLED;
  const handler = createJsonRateLimitHandler();

  const apiLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: overrides.apiRateLimitMax ?? 120,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip,
    handler,
  });

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: overrides.authRateLimitMax ?? 20,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip,
    handler,
  });

  return { apiLimiter, authLimiter };
}
