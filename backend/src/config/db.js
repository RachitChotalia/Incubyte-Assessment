import { PrismaClient } from '@prisma/client';

let prismaInstance = null;

/**
 * Return the singleton PrismaClient instance for the active DATABASE_URL.
 */
export function getPrismaClient() {
  if (!prismaInstance) {
    prismaInstance = new PrismaClient();
  }
  return prismaInstance;
}

/**
 * Execute a lightweight PostgreSQL query to verify DB connectivity.
 */
export async function checkDatabaseHealth() {
  const prisma = getPrismaClient();
  await prisma.$queryRaw`SELECT 1`;
  return true;
}

/**
 * Gracefully disconnect the singleton PrismaClient instance.
 */
export async function disconnectPrisma() {
  if (prismaInstance) {
    await prismaInstance.$disconnect();
    prismaInstance = null;
  }
}
