import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { Prisma } from '@prisma/client';
import {
  checkDatabaseHealth,
  disconnectPrisma,
  getPrismaClient,
} from '../../src/config/db.js';
import { resetTestDatabase } from '../helpers/testDb.js';

describe('Database schema, constraints, and Prisma client (Chapter 2)', () => {
  const prisma = getPrismaClient();

  beforeEach(async () => {
    await resetTestDatabase(prisma);
  });

  afterAll(async () => {
    await disconnectPrisma();
  });

  it('connects to PostgreSQL and passes health check', async () => {
    const healthy = await checkDatabaseHealth();
    expect(healthy).toBe(true);
  });

  it('persists users with CUSTOMER role and tokenVersion=1 defaults and enforces unique email', async () => {
    const user = await prisma.user.create({
      data: {
        name: 'Alice Customer',
        email: 'alice@example.com',
        passwordHash: 'hashed-password',
      },
    });

    expect(user.id).toBeTruthy();
    expect(user.role).toBe('CUSTOMER');
    expect(user.tokenVersion).toBe(1);

    await expect(
      prisma.user.create({
        data: {
          name: 'Alice Duplicate',
          email: 'alice@example.com',
          passwordHash: 'hashed-password-2',
        },
      }),
    ).rejects.toMatchObject({ code: 'P2002' });
  });

  it('persists events with exact Decimal pricing, UTC Timestamptz, and unique eventCode', async () => {
    const eventDate = new Date('2027-06-15T18:30:00.000Z');
    const event = await prisma.event.create({
      data: {
        eventCode: 'CONF-2027',
        name: 'Tech Summit',
        venue: 'Bengaluru Convention Center',
        category: 'conference',
        dateTime: eventDate,
        ticketPrice: new Prisma.Decimal('19.99'),
        seatsAvailable: 100,
      },
    });

    expect(event.ticketPrice.toString()).toBe('19.99');
    expect(event.dateTime.toISOString()).toBe(eventDate.toISOString());
    expect(event.deletedAt).toBeNull();

    await expect(
      prisma.event.create({
        data: {
          eventCode: 'CONF-2027',
          name: 'Duplicate Event',
          venue: 'Another Venue',
          category: 'conference',
          dateTime: eventDate,
          ticketPrice: new Prisma.Decimal('25.00'),
          seatsAvailable: 50,
        },
      }),
    ).rejects.toMatchObject({ code: 'P2002' });
  });

  it('enforces PostgreSQL CHECK constraints against negative seats, negative prices, and zero tickets', async () => {
    const user = await prisma.user.create({
      data: {
        name: 'Bob',
        email: 'bob@example.com',
        passwordHash: 'hashed',
      },
    });

    const event = await prisma.event.create({
      data: {
        eventCode: 'CHK-01',
        name: 'Rock Night',
        venue: 'Arena',
        category: 'concert',
        dateTime: new Date('2027-07-01T20:00:00.000Z'),
        ticketPrice: new Prisma.Decimal('49.50'),
        seatsAvailable: 10,
      },
    });

    await expect(
      prisma.event.update({
        where: { id: event.id },
        data: { seatsAvailable: -1 },
      }),
    ).rejects.toThrow();

    await expect(
      prisma.event.create({
        data: {
          eventCode: 'CHK-02',
          name: 'Invalid Price Event',
          venue: 'Arena',
          category: 'concert',
          dateTime: new Date('2027-07-01T20:00:00.000Z'),
          ticketPrice: new Prisma.Decimal('-5.00'),
          seatsAvailable: 10,
        },
      }),
    ).rejects.toThrow();

    await expect(
      prisma.booking.create({
        data: {
          userId: user.id,
          eventId: event.id,
          tickets: 0,
          unitPrice: new Prisma.Decimal('49.50'),
          totalPrice: new Prisma.Decimal('0.00'),
        },
      }),
    ).rejects.toThrow();

    await expect(
      prisma.booking.create({
        data: {
          userId: user.id,
          eventId: event.id,
          tickets: 1,
          unitPrice: new Prisma.Decimal('49.50'),
          totalPrice: new Prisma.Decimal('-1.00'),
        },
      }),
    ).rejects.toThrow();
  });

  it('preserves Decimal booking totals, enforces ON DELETE RESTRICT, and handles null vs duplicate idempotency keys', async () => {
    const user = await prisma.user.create({
      data: {
        name: 'Carol',
        email: 'carol@example.com',
        passwordHash: 'hashed',
      },
    });

    const event = await prisma.event.create({
      data: {
        eventCode: 'DEC-01',
        name: 'Jazz Evening',
        venue: 'Blue Note',
        category: 'concert',
        dateTime: new Date('2027-08-10T19:00:00.000Z'),
        ticketPrice: new Prisma.Decimal('19.99'),
        seatsAvailable: 20,
      },
    });

    const unitPrice = event.ticketPrice;
    const totalPrice = unitPrice.mul(3);

    const b1 = await prisma.booking.create({
      data: {
        userId: user.id,
        eventId: event.id,
        tickets: 3,
        unitPrice,
        totalPrice,
      },
    });
    expect(b1.totalPrice.toString()).toBe('59.97');
    expect(b1.status).toBe('CONFIRMED');

    // Multiple null idempotency keys are allowed for the same user
    const b2 = await prisma.booking.create({
      data: {
        userId: user.id,
        eventId: event.id,
        tickets: 1,
        unitPrice,
        totalPrice: unitPrice,
      },
    });
    expect(b2.id).toBeTruthy();

    // Non-null idempotency key must be unique per user
    await prisma.booking.create({
      data: {
        userId: user.id,
        eventId: event.id,
        tickets: 1,
        unitPrice,
        totalPrice: unitPrice,
        idempotencyKey: 'req-abc-123',
      },
    });

    await expect(
      prisma.booking.create({
        data: {
          userId: user.id,
          eventId: event.id,
          tickets: 1,
          unitPrice,
          totalPrice: unitPrice,
          idempotencyKey: 'req-abc-123',
        },
      }),
    ).rejects.toMatchObject({ code: 'P2002' });

    // Hard-deleting event or user with bookings is blocked by ON DELETE RESTRICT
    await expect(
      prisma.event.delete({ where: { id: event.id } }),
    ).rejects.toThrow();

    await expect(
      prisma.user.delete({ where: { id: user.id } }),
    ).rejects.toThrow();
  });
});
