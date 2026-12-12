import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcrypt';
import dotenv from 'dotenv';
import { Prisma } from '@prisma/client';
import { disconnectPrisma, getPrismaClient } from '../src/config/db.js';

const SALT_ROUNDS = 10;

const daysFromNow = (days) => new Date(Date.now() + days * 24 * 60 * 60 * 1000);

/**
 * Seed initial admin, customer, and upcoming sample events idempotently.
 */
export async function seedDatabase(prisma = getPrismaClient()) {
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'Admin@12345';
  const organiserPassword = process.env.SEED_ORGANISER_PASSWORD || 'Organiser@12345';
  const customerPassword = process.env.SEED_CUSTOMER_PASSWORD || 'Customer@12345';

  const [adminHash, organiserHash, customerHash] = await Promise.all([
    bcrypt.hash(adminPassword, SALT_ROUNDS),
    bcrypt.hash(organiserPassword, SALT_ROUNDS),
    bcrypt.hash(customerPassword, SALT_ROUNDS),
  ]);

  await prisma.user.upsert({
    where: { email: 'admin@eventbook.local' },
    update: {
      name: 'Platform Admin',
      role: 'ADMIN',
      adminStatus: 'APPROVED',
      passwordHash: adminHash,
    },
    create: {
      name: 'Platform Admin',
      email: 'admin@eventbook.local',
      passwordHash: adminHash,
      role: 'ADMIN',
      adminStatus: 'APPROVED',
    },
  });

  await prisma.user.upsert({
    where: { email: 'organiser@eventbook.local' },
    update: {
      name: 'Event Organiser',
      role: 'ORGANISER',
      adminStatus: 'APPROVED',
      passwordHash: organiserHash,
    },
    create: {
      name: 'Event Organiser',
      email: 'organiser@eventbook.local',
      passwordHash: organiserHash,
      role: 'ORGANISER',
      adminStatus: 'APPROVED',
    },
  });

  await prisma.user.upsert({
    where: { email: 'customer@eventbook.local' },
    update: {
      name: 'Demo Customer',
      role: 'CUSTOMER',
      adminStatus: 'APPROVED',
      passwordHash: customerHash,
    },
    create: {
      name: 'Demo Customer',
      email: 'customer@eventbook.local',
      passwordHash: customerHash,
      role: 'CUSTOMER',
      adminStatus: 'APPROVED',
    },
  });

  const sampleEvents = [
    {
      eventCode: 'EVT-CONCERT-01',
      name: 'Midnight Symphony Live',
      venue: 'Royal Opera Hall',
      category: 'concert',
      dateTime: daysFromNow(30),
      ticketPrice: new Prisma.Decimal('49.99'),
      seatsAvailable: 120,
    },
    {
      eventCode: 'EVT-CONF-01',
      name: 'Cloud & Architecture Summit',
      venue: 'Tech Convention Center',
      category: 'conference',
      dateTime: daysFromNow(45),
      ticketPrice: new Prisma.Decimal('149.00'),
      seatsAvailable: 250,
    },
    {
      eventCode: 'EVT-SPORTS-01',
      name: 'Premier Championship Finals',
      venue: 'National Stadium',
      category: 'sports',
      dateTime: daysFromNow(60),
      ticketPrice: new Prisma.Decimal('75.50'),
      seatsAvailable: 500,
    },
    {
      eventCode: 'EVT-THEATRE-01',
      name: 'The Glass Stage Play',
      venue: 'Grand Civic Theatre',
      category: 'theatre',
      dateTime: daysFromNow(75),
      ticketPrice: new Prisma.Decimal('60.00'),
      seatsAvailable: 80,
    },
  ];

  for (const event of sampleEvents) {
    await prisma.event.upsert({
      where: { eventCode: event.eventCode },
      update: {
        name: event.name,
        venue: event.venue,
        category: event.category,
        dateTime: event.dateTime,
        ticketPrice: event.ticketPrice,
        seatsAvailable: event.seatsAvailable,
        deletedAt: null,
      },
      create: event,
    });
  }
}

const currentFilePath = fileURLToPath(import.meta.url);
const executedFilePath = process.argv[1] ? path.resolve(process.argv[1]) : '';

if (executedFilePath === currentFilePath) {
  dotenv.config({ path: path.resolve(path.dirname(currentFilePath), '../.env') });
  seedDatabase()
    .then(() => {
      console.log('Database seeded successfully.');
    })
    .catch((err) => {
      console.error('Database seed failed:', err);
      process.exitCode = 1;
    })
    .finally(() => disconnectPrisma());
}
