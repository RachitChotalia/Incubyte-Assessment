import { z } from 'zod';

export const adminIdParamSchema = {
  params: z.object({
    id: z.string().uuid('Invalid admin user ID format'),
  }),
};
