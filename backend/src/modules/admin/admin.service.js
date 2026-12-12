import { NotFoundError } from '../../errors/AppError.js';
import { sanitizeUser } from '../auth/auth.service.js';
import { createUsersRepository } from '../users/users.repository.js';

export function createAdminService({ usersRepository = createUsersRepository() } = {}) {
  return {
    async listAdmins() {
      const admins = await usersRepository.findAdminUsers();
      return admins.map(sanitizeUser);
    },

    async approveAdmin(id) {
      const updated = await usersRepository.updateAdminApprovalStatus({
        id,
        adminStatus: 'APPROVED',
        revokeSession: false,
      });
      if (!updated) {
        throw new NotFoundError('Admin user not found');
      }
      return sanitizeUser(updated);
    },

    async rejectAdmin(id) {
      const updated = await usersRepository.updateAdminApprovalStatus({
        id,
        adminStatus: 'REJECTED',
        revokeSession: true,
      });
      if (!updated) {
        throw new NotFoundError('Admin user not found');
      }
      return sanitizeUser(updated);
    },
  };
}
