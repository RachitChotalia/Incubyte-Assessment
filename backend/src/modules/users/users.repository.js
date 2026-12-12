import { getPrismaClient } from '../../config/db.js';

export const SAFE_USER_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
  adminStatus: true,
  createdAt: true,
};

export function createUsersRepository(prisma = getPrismaClient()) {
  return {
    findAuthByEmail(email) {
      return prisma.user.findUnique({
        where: { email },
        select: {
          ...SAFE_USER_SELECT,
          passwordHash: true,
          tokenVersion: true,
        },
      });
    },

    findAuthById(id) {
      return prisma.user.findUnique({
        where: { id },
        select: {
          ...SAFE_USER_SELECT,
          tokenVersion: true,
        },
      });
    },

    createUser({ name, email, passwordHash, role = 'CUSTOMER', adminStatus = 'APPROVED' }) {
      return prisma.user.create({
        data: {
          name,
          email,
          passwordHash,
          role,
          adminStatus,
        },
        select: {
          ...SAFE_USER_SELECT,
          tokenVersion: true,
        },
      });
    },

    createCustomer({ name, email, passwordHash }) {
      return this.createUser({
        name,
        email,
        passwordHash,
        role: 'CUSTOMER',
        adminStatus: 'APPROVED',
      });
    },

    upsertMasterAdmin({ email, passwordHash }) {
      return prisma.user.upsert({
        where: { email },
        update: {
          name: 'Master Admin',
          role: 'MASTER_ADMIN',
          adminStatus: 'APPROVED',
        },
        create: {
          name: 'Master Admin',
          email,
          passwordHash,
          role: 'MASTER_ADMIN',
          adminStatus: 'APPROVED',
        },
        select: {
          ...SAFE_USER_SELECT,
          tokenVersion: true,
        },
      });
    },

    findAdminUsers() {
      return prisma.user.findMany({
        where: { role: 'ADMIN' },
        select: {
          ...SAFE_USER_SELECT,
          updatedAt: true,
        },
        orderBy: [{ createdAt: 'desc' }],
      });
    },

    async updateAdminApprovalStatus({ id, adminStatus, revokeSession = false }) {
      const existing = await prisma.user.findUnique({
        where: { id },
        select: { id: true, role: true },
      });

      if (!existing || existing.role !== 'ADMIN') {
        return null;
      }

      return prisma.user.update({
        where: { id },
        data: {
          adminStatus,
          ...(revokeSession ? { tokenVersion: { increment: 1 } } : {}),
        },
        select: {
          ...SAFE_USER_SELECT,
          updatedAt: true,
        },
      });
    },

    incrementTokenVersion(id) {
      return prisma.user.update({
        where: { id },
        data: {
          tokenVersion: { increment: 1 },
        },
        select: {
          id: true,
          tokenVersion: true,
        },
      });
    },
  };
}
