import { Prisma } from '@prisma/client';
import { z } from 'zod';

const PRICE_REGEX = /^\d+(\.\d{1,2})?$/;
const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const emptyStringToUndefined = (value) => {
  if (typeof value === 'string' && value.trim() === '') {
    return undefined;
  }
  return value;
};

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

function queryDateSchema(isEndOfDay) {
  return z.string().trim().transform((value, ctx) => {
    if (DATE_ONLY_REGEX.test(value)) {
      const suffix = isEndOfDay ? 'T23:59:59.999Z' : 'T00:00:00.000Z';
      const parsed = new Date(`${value}${suffix}`);
      if (Number.isNaN(parsed.getTime()) || !parsed.toISOString().startsWith(value)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Invalid calendar date' });
        return z.NEVER;
      }
      return parsed;
    }

    const isoCheck = z.string().datetime({ offset: true }).safeParse(value);
    if (!isoCheck.success) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Date must be YYYY-MM-DD or ISO 8601 timestamp with timezone',
      });
      return z.NEVER;
    }

    return new Date(isoCheck.data);
  });
}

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

export const listEventsSchema = {
  query: z
    .object({
      includePast: z.preprocess(
        emptyStringToUndefined,
        z
          .enum(['true', 'false'])
          .optional()
          .transform((value) => value === 'true'),
      ),
    })
    .strict(),
};

export const searchEventsSchema = {
  query: z
    .object({
      q: z.preprocess(emptyStringToUndefined, z.string().trim().min(1).max(150).optional()),
      name: z.preprocess(emptyStringToUndefined, z.string().trim().min(1).max(150).optional()),
      venue: z.preprocess(emptyStringToUndefined, z.string().trim().min(1).max(200).optional()),
      category: z.preprocess(emptyStringToUndefined, z.string().trim().min(1).max(50).optional()),
      startDate: z.preprocess(emptyStringToUndefined, queryDateSchema(false).optional()),
      endDate: z.preprocess(emptyStringToUndefined, queryDateSchema(true).optional()),
      minPrice: z.preprocess(emptyStringToUndefined, decimalPriceSchema.optional()),
      maxPrice: z.preprocess(emptyStringToUndefined, decimalPriceSchema.optional()),
    })
    .strict()
    .refine((data) => !(data.startDate && data.endDate && data.startDate > data.endDate), {
      message: 'startDate must be before or equal to endDate',
      path: ['startDate'],
    })
    .refine((data) => !(data.minPrice && data.maxPrice && data.minPrice.gt(data.maxPrice)), {
      message: 'minPrice must be less than or equal to maxPrice',
      path: ['minPrice'],
    }),
};
