import express from 'express';
import { createAuthenticateMiddleware } from '../../middleware/authenticate.js';
import { validate } from '../../middleware/validate.js';
import { createUsersRepository } from '../users/users.repository.js';
import { createBookingsController } from './bookings.controller.js';
import { createBookingsRepository } from './bookings.repository.js';
import { createBookingsService } from './bookings.service.js';
import { bookEventSchema, cancelBookingSchema } from './bookings.validation.js';

export function createEventBookingRouter({
  env,
  usersRepository = createUsersRepository(),
  bookingsRepository = createBookingsRepository(),
} = {}) {
  const router = express.Router();
  const authenticate = createAuthenticateMiddleware({ env, usersRepository });
  const bookingsService = createBookingsService({ bookingsRepository });
  const controller = createBookingsController({ bookingsService });

  router.use(authenticate);
  router.post('/:id/book', validate(bookEventSchema), controller.book);

  return router;
}

export function createBookingsRouter({
  env,
  usersRepository = createUsersRepository(),
  bookingsRepository = createBookingsRepository(),
} = {}) {
  const router = express.Router();
  const authenticate = createAuthenticateMiddleware({ env, usersRepository });
  const bookingsService = createBookingsService({ bookingsRepository });
  const controller = createBookingsController({ bookingsService });

  router.use(authenticate);
  router.get('/me', controller.listMine);
  router.post('/:id/cancel', validate(cancelBookingSchema), controller.cancel);

  return router;
}
