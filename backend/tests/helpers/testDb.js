/**
 * Truncate all tables in the local test PostgreSQL database between tests.
 * Refuses to run unless connected to a database whose name ends with `_test`.
 */
export async function resetTestDatabase(prisma) {
  const [{ current_database: dbName }] = await prisma.$queryRaw`
    SELECT current_database()
  `;

  if (!dbName || !dbName.endsWith('_test')) {
    throw new Error(
      `Refusing to truncate non-test database "${dbName}". Database name must end with "_test".`,
    );
  }

  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE "bookings", "events", "users" RESTART IDENTITY CASCADE;',
  );
}
