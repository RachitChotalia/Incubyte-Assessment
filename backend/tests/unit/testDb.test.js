import { describe, expect, it, vi } from 'vitest';
import { resetTestDatabase } from '../helpers/testDb.js';

describe('testDb safety guard', () => {
  it('refuses to truncate a database whose name does not end with _test', async () => {
    const fakePrisma = {
      $queryRaw: vi.fn().mockResolvedValue([{ current_database: 'event_booking_dev' }]),
      $executeRawUnsafe: vi.fn(),
    };

    await expect(resetTestDatabase(fakePrisma)).rejects.toThrow(
      /Refusing to truncate non-test database/,
    );
    expect(fakePrisma.$executeRawUnsafe).not.toHaveBeenCalled();
  });
});
