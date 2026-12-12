import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { disconnectPrisma, getPrismaClient } from '../../src/config/db.js';
import { seedDatabase } from '../../prisma/seed.js';
import { resetTestDatabase } from '../helpers/testDb.js';

describe('Database seed script (idempotency)', () => {
  const prisma = getPrismaClient();

  beforeEach(async () => {
    await resetTestDatabase(prisma);
  });

  afterAll(async () => {
    await disconnectPrisma();
  });

  it('seeds admin, customer, and sample upcoming events idempotently without duplicates', async () => {
    await seedDatabase(prisma);
    await seedDatabase(prisma);

    const users = await prisma.user.findMany({ orderBy: { email: 'asc' } });
    const events = await prisma.event.findMany({ orderBy: { eventCode: 'asc' } });

    expect(users).toHaveLength(3);
    expect(
      users.some(
        (u) =>
          u.role === 'ADMIN' &&
          u.adminStatus === 'APPROVED' &&
          u.email === 'admin@eventbook.local',
      ),
    ).toBe(true);
    expect(
      users.some((u) => u.role === 'ORGANISER' && u.email === 'organiser@eventbook.local'),
    ).toBe(true);
    expect(users.some((u) => u.role === 'CUSTOMER' && u.email === 'customer@eventbook.local')).toBe(
      true,
    );
    expect(events).toHaveLength(4);
    expect(events.every((e) => e.dateTime > new Date() && e.approvalStatus === 'APPROVED')).toBe(
      true,
    );
  });
});
