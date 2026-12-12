import express from 'express';
import { createAuthenticateMiddleware } from '../../middleware/authenticate.js';
import { requireRole } from '../../middleware/authorize.js';
import { validate } from '../../middleware/validate.js';
import { createUsersRepository } from '../users/users.repository.js';
import { createAdminController } from './admin.controller.js';
import { createAdminService } from './admin.service.js';
import { adminIdParamSchema } from './admin.validation.js';

export function createAdminRouter({
  env,
  usersRepository = createUsersRepository(),
} = {}) {
  const router = express.Router();
  const authenticate = createAuthenticateMiddleware({ env, usersRepository });
  const adminService = createAdminService({ usersRepository });
  const controller = createAdminController({ adminService });

  router.use(authenticate, requireRole('MASTER_ADMIN'));

  router.get('/admins', controller.listAdmins);
  router.post('/admins/:id/approve', validate(adminIdParamSchema), controller.approveAdmin);
  router.post('/admins/:id/reject', validate(adminIdParamSchema), controller.rejectAdmin);

  return router;
}
