import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

const postgresUrlSchema = z
  .string({ required_error: 'is required' })
  .trim()
  .min(1, 'is required')
  .url('must be a valid URL')
  .refine(
    (value) => value.startsWith('postgresql://') || value.startsWith('postgres://'),
    'must be a PostgreSQL connection URL',
  );

const emptyToUndefined = (value) => {
  if (typeof value === 'string' && value.trim() === '') {
    return undefined;
  }
  return value;
};

const envSchema = z.object({
  NODE_ENV: z.preprocess(
    emptyToUndefined,
    z.enum(['development', 'test', 'production']).default('development'),
  ),
  PORT: z.preprocess(
    emptyToUndefined,
    z.coerce
      .number({ invalid_type_error: 'must be a valid port number' })
      .int('must be an integer')
      .min(1, 'must be between 1 and 65535')
      .max(65535, 'must be between 1 and 65535')
      .default(5000),
  ),
  DATABASE_URL: postgresUrlSchema,
  DIRECT_URL: z.preprocess(emptyToUndefined, postgresUrlSchema.optional()),
  JWT_SECRET: z
    .string({ required_error: 'is required' })
    .refine((value) => value.trim().length >= 32, 'must be at least 32 characters'),
  JWT_EXPIRES_IN: z.preprocess(
    emptyToUndefined,
    z.string().trim().min(1).default('2h'),
  ),
  CSRF_SECRET: z
    .string({ required_error: 'is required' })
    .refine((value) => value.trim().length >= 32, 'must be at least 32 characters'),
  CORS_ORIGIN: z
    .string({ required_error: 'is required' })
    .trim()
    .url('must be a valid URL'),
  MASTER_ADMIN_EMAIL: z
    .string({ required_error: 'is required' })
    .trim()
    .email('must be a valid email address')
    .transform((value) => value.toLowerCase()),
  MASTER_ADMIN_PASSWORD: z
    .string({ required_error: 'is required' })
    .min(8, 'must be at least 8 characters')
    .max(128, 'must not exceed 128 characters'),
  RATE_LIMIT_ENABLED: z.preprocess(
    emptyToUndefined,
    z
      .union([z.boolean(), z.enum(['true', 'false'])])
      .optional(),
  ),
});

/**
 * Parse and validate an environment object without leaking secret values.
 */
export function parseEnv(rawEnv = process.env) {
  const result = envSchema.safeParse(rawEnv);

  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${details}`);
  }

  const parsed = result.data;
  const rateLimitEnabled =
    parsed.RATE_LIMIT_ENABLED === undefined
      ? parsed.NODE_ENV !== 'test'
      : parsed.RATE_LIMIT_ENABLED === true || parsed.RATE_LIMIT_ENABLED === 'true';

  return {
    NODE_ENV: parsed.NODE_ENV,
    PORT: parsed.PORT,
    DATABASE_URL: parsed.DATABASE_URL,
    DIRECT_URL: parsed.DIRECT_URL ?? parsed.DATABASE_URL,
    JWT_SECRET: parsed.JWT_SECRET,
    JWT_EXPIRES_IN: parsed.JWT_EXPIRES_IN,
    CSRF_SECRET: parsed.CSRF_SECRET,
    CORS_ORIGIN: parsed.CORS_ORIGIN,
    MASTER_ADMIN_EMAIL: parsed.MASTER_ADMIN_EMAIL,
    MASTER_ADMIN_PASSWORD: parsed.MASTER_ADMIN_PASSWORD,
    RATE_LIMIT_ENABLED: rateLimitEnabled,
  };
}

const backendEnvPath = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../.env',
);

/**
 * Load .env file (if present) and validate process.env on startup.
 */
export function loadEnv(options = {}) {
  const envOptions = { ...options };
  if (!envOptions.path && !fs.existsSync(path.resolve(process.cwd(), '.env')) && fs.existsSync(backendEnvPath)) {
    envOptions.path = backendEnvPath;
  }
  dotenv.config(envOptions);
  return parseEnv(process.env);
}
