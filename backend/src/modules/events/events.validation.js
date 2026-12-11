import { Prisma } from '@prisma/client';
import { z } from 'zod';

const PRICE_REGEX = /^\d+(\.\d{1,2})?$/;

const decimalPriceSchema = z
  .union([z.number(), z.string()])
  .transform((value, ctx) => {
    if (typeof value === 'number' && !Number.isFinite(value)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Ticket price must be a finite number' });
      return z.NEVER;
    }

    const normalized = String(value).trim();
    if (!PRICE_REGEX.test(normalized)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Ticket price must be a non-negative amount with up to 2 decimal places',
      });
      return z.NEVER;
    }

    return new Prisma.Decimal(normalized);
  });

const isoDateTimeSchema = z
  .string({ required_error: 'Event date and time is required' })
  .datetime({ offset: true, message: 'dateTime must be a valid ISO 8601 timestamp with timezone' })
  .transform((value) => new Date(value));

const eventBodySchema = z.object({
  eventCode: z.string().trim().min(1, 'Event code is required').max(50),
  name: z.string().trim().min(2, 'Event name must be at least 2 characters').max(150),
  venue: z.string().trim().min(2, 'Venue must be at least 2 characters').max(200),
  category: z.string().trim().min(2, 'Category must be at least 2 characters').max(50),
  dateTime: isoDateTimeSchema,
  ticketPrice: decimalPriceSchema,
  seatsAvailable: z
    .number({ invalid_type_error: 'seatsAvailable must be a whole number' })
    .int('seatsAvailable must be a whole number')
    .min(0, 'seatsAvailable must be 0 or greater'),
});

export const eventIdParamSchema = {
  params: z.object({
    id: z.string().uuid('Invalid event ID format'),
  }),
};

export const createEventSchema = {
  body: eventBodySchema.strict(),
};

export const updateEventSchema = {
  params: eventIdParamSchema.params,
  body: eventBodySchema
    .partial()
    .strict()
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided for update',
    }),
};

export const addSeatsSchema = {
  params: eventIdParamSchema.params,
  body: z
    .object({
      seats: z
        .number({ invalid_type_error: 'seats must be a whole number' })
        .int('seats must be a whole number')
        .min(1, 'seats must be at least 1'),
    })
    .strict(),
};
