import express from 'express';
import { createAuthenticateMiddleware } from '../../middleware/authenticate.js';
import { requireRole } from '../../middleware/authorize.js';
import { validate } from '../../middleware/validate.js';
import { createUsersRepository } from '../users/users.repository.js';
import { createEventsController } from './events.controller.js';
import { createEventsRepository } from './events.repository.js';
import { createEventsService } from './events.service.js';
import {
  addSeatsSchema,
  createEventSchema,
  eventIdParamSchema,
  listEventsSchema,
  searchEventsSchema,
  updateEventSchema,
} from './events.validation.js';

export function createEventsRouter({
  env,
  usersRepository = createUsersRepository(),
  eventsRepository = createEventsRepository(),
} = {}) {
  const router = express.Router();
  const authenticate = createAuthenticateMiddleware({ env, usersRepository });
  const eventsService = createEventsService({ eventsRepository });
  const controller = createEventsController({ eventsService });

  router.use(authenticate);

  router.get('/', validate(listEventsSchema), controller.list);
  router.get('/search', validate(searchEventsSchema), controller.search);
  router.get('/pending', requireRole('ADMIN', 'MASTER_ADMIN'), controller.listPending);
  router.get('/mine', requireRole('ORGANISER', 'ADMIN', 'MASTER_ADMIN'), controller.listMine);
  router.get('/:id', validate(eventIdParamSchema), controller.getById);

  router.post(
    '/',
    requireRole('ADMIN', 'MASTER_ADMIN', 'ORGANISER'),
    validate(createEventSchema),
    controller.create,
  );

  router.post(
    '/:id/approve',
    requireRole('ADMIN', 'MASTER_ADMIN'),
    validate(eventIdParamSchema),
    controller.approve,
  );

  router.post(
    '/:id/reject',
    requireRole('ADMIN', 'MASTER_ADMIN'),
    validate(eventIdParamSchema),
    controller.reject,
  );

  router.put(
    '/:id',
    requireRole('ADMIN', 'MASTER_ADMIN'),
    validate(updateEventSchema),
    controller.update,
  );

  router.delete(
    '/:id',
    requireRole('ADMIN', 'MASTER_ADMIN'),
    validate(eventIdParamSchema),
    controller.remove,
  );

  router.post(
    '/:id/add-seats',
    requireRole('ADMIN', 'MASTER_ADMIN'),
    validate(addSeatsSchema),
    controller.addSeats,
  );

  return router;
}
