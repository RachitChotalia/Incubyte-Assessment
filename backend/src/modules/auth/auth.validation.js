import { z } from 'zod';

const baseAccountFields = {
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  email: z
    .string()
    .trim()
    .email('Valid email address is required')
    .max(255)
    .transform((value) => value.toLowerCase()),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password must not exceed 128 characters'),
};

export const registerSchema = {
  body: z
    .object({
      ...baseAccountFields,
      role: z.enum(['CUSTOMER', 'ORGANISER']).default('CUSTOMER'),
    })
    .strict(),
};

export const adminRegisterSchema = {
  body: z.object(baseAccountFields).strict(),
};

export const loginSchema = {
  body: z
    .object({
      email: z
        .string()
        .trim()
        .email('Valid email address is required')
        .max(255)
        .transform((value) => value.toLowerCase()),
      password: z.string().min(1, 'Password is required').max(128),
    })
    .strict(),
};
