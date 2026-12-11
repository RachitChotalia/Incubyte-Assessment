import { getPrismaClient } from '../../config/db.js';

export const SAFE_USER_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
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

    createCustomer({ name, email, passwordHash }) {
      return prisma.user.create({
        data: {
          name,
          email,
          passwordHash,
          role: 'CUSTOMER',
        },
        select: {
          ...SAFE_USER_SELECT,
          tokenVersion: true,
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
