import { Prisma } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { disconnectPrisma, getPrismaClient } from '../../src/config/db.js';
import { loadEnv } from '../../src/config/env.js';
import { createAdminAgent, registerUserAgent } from '../helpers/authHelper.js';
import { resetTestDatabase } from '../helpers/testDb.js';

describe('Event Discovery, Search & Filtering APIs (Chapter 6)', () => {
  const env = loadEnv();
  const prisma = getPrismaClient();
  const app = createApp({ env });

  async function seedCatalog() {
    const pastDate = new Date('2024-01-10T18:00:00.000Z');
    const soonDate = new Date('2027-05-10T18:00:00.000Z');
    const midDate = new Date('2027-06-15T19:30:00.000Z');
    const laterDate = new Date('2027-08-20T20:00:00.000Z');

    const [past, soldOut, concert, conference, deleted] = await Promise.all([
      prisma.event.create({
        data: {
          eventCode: 'PAST-01',
          name: 'Past Retro Concert',
          venue: 'Old Hall',
          category: 'concert',
          dateTime: pastDate,
          ticketPrice: new Prisma.Decimal('25.00'),
          seatsAvailable: 50,
        },
      }),
      prisma.event.create({
        data: {
          eventCode: 'SOLD-01',
          name: 'Sold Out Finals',
          venue: 'National Arena',
          category: 'sports',
          dateTime: soonDate,
          ticketPrice: new Prisma.Decimal('80.00'),
          seatsAvailable: 0,
        },
      }),
      prisma.event.create({
        data: {
          eventCode: 'CONC-01',
          name: 'Midnight Jazz Night',
          venue: 'Blue Note Club',
          category: 'Concert',
          dateTime: midDate,
          ticketPrice: new Prisma.Decimal('45.50'),
          seatsAvailable: 100,
        },
      }),
      prisma.event.create({
        data: {
          eventCode: 'CONF-01',
          name: 'Architecture Summit',
          venue: 'Grand Convention Center',
          category: 'conference',
          dateTime: laterDate,
          ticketPrice: new Prisma.Decimal('199.99'),
          seatsAvailable: 200,
        },
      }),
      prisma.event.create({
        data: {
          eventCode: 'DEL-01',
          name: 'Deleted Jazz Show',
          venue: 'Blue Note Club',
          category: 'concert',
          dateTime: laterDate,
          ticketPrice: new Prisma.Decimal('30.00'),
          seatsAvailable: 40,
          deletedAt: new Date(),
        },
      }),
    ]);

    return { past, soldOut, concert, conference, deleted };
  }

  beforeEach(async () => {
    await resetTestDatabase(prisma);
  });

  afterAll(async () => {
    await disconnectPrisma();
  });

  it('requires authentication for GET /api/events, /api/events/search, and /api/events/:id', async () => {
    const { concert } = await seedCatalog();

    expect((await request(app).get('/api/events')).status).toBe(401);
    expect((await request(app).get('/api/events/search')).status).toBe(401);
    expect((await request(app).get(`/api/events/${concert.id}`)).status).toBe(401);
  });

  it('lists upcoming non-deleted events sorted chronologically (including sold-out) and restricts includePast to ADMIN', async () => {
    await seedCatalog();
    const { agent: customerAgent } = await registerUserAgent(app);
    const { agent: adminAgent } = await createAdminAgent(app, prisma);

    const res = await customerAgent.get('/api/events');
    expect(res.status).toBe(200);
    expect(res.body.events.map((e) => e.eventCode)).toEqual([
      'SOLD-01',
      'CONC-01',
      'CONF-01',
    ]);

    // Customer cannot request includePast=true -> 403
    expect((await customerAgent.get('/api/events?includePast=true')).status).toBe(403);

    // Admin with includePast=true sees active past + upcoming, excluding soft-deleted
    const adminAllRes = await adminAgent.get('/api/events?includePast=true');
    expect(adminAllRes.status).toBe(200);
    expect(adminAllRes.body.events.map((e) => e.eventCode)).toEqual([
      'PAST-01',
      'SOLD-01',
      'CONC-01',
      'CONF-01',
    ]);
  });

  it('searches upcoming events by name, venue, category, keyword q, date range, and price range', async () => {
    await seedCatalog();
    const { agent: customerAgent } = await registerUserAgent(app);

    // Name (case-insensitive partial) — must exclude deleted & past events
    const byName = await customerAgent.get('/api/events/search?name=jazz');
    expect(byName.status).toBe(200);
    expect(byName.body.events.map((e) => e.eventCode)).toEqual(['CONC-01']);

    // Venue (partial)
    const byVenue = await customerAgent.get('/api/events/search?venue=convention');
    expect(byVenue.status).toBe(200);
    expect(byVenue.body.events.map((e) => e.eventCode)).toEqual(['CONF-01']);

    // Category (case-insensitive)
    const byCategory = await customerAgent.get('/api/events/search?category=concert');
    expect(byCategory.status).toBe(200);
    expect(byCategory.body.events.map((e) => e.eventCode)).toEqual(['CONC-01']);

    // Keyword q (matches name, venue, or eventCode)
    const byKeyword = await customerAgent.get('/api/events/search?q=blue%20note');
    expect(byKeyword.status).toBe(200);
    expect(byKeyword.body.events.map((e) => e.eventCode)).toEqual(['CONC-01']);

    const byCodeKeyword = await customerAgent.get('/api/events/search?q=conf-01');
    expect(byCodeKeyword.status).toBe(200);
    expect(byCodeKeyword.body.events.map((e) => e.eventCode)).toEqual(['CONF-01']);

    // Combined multi-filter query
    const combined = await customerAgent.get(
      '/api/events/search?category=concert&minPrice=40&maxPrice=50&startDate=2027-06-01&endDate=2027-06-30',
    );
    expect(combined.status).toBe(200);
    expect(combined.body.events.map((e) => e.eventCode)).toEqual(['CONC-01']);

    // Date range using YYYY-MM-DD (same-day startDate & endDate must include evening event)
    const bySameDay = await customerAgent.get(
      '/api/events/search?startDate=2027-06-15&endDate=2027-06-15',
    );
    expect(bySameDay.status).toBe(200);
    expect(bySameDay.body.events.map((e) => e.eventCode)).toEqual(['CONC-01']);

    // Price range inclusive boundaries
    const byPrice = await customerAgent.get('/api/events/search?minPrice=45.50&maxPrice=80.00');
    expect(byPrice.status).toBe(200);
    expect(byPrice.body.events.map((e) => e.eventCode)).toEqual(['SOLD-01', 'CONC-01']);

    // Empty query parameters from UI should act as unset filters
    const emptyParams = await customerAgent.get(
      '/api/events/search?name=&venue=&category=&minPrice=&maxPrice=',
    );
    expect(emptyParams.status).toBe(200);
    expect(emptyParams.body.events.map((e) => e.eventCode)).toEqual([
      'SOLD-01',
      'CONC-01',
      'CONF-01',
    ]);
  });

  it('rejects invalid search parameters and ranges with 400 VALIDATION_ERROR', async () => {
    const { agent: customerAgent } = await registerUserAgent(app);

    const invalidQueries = [
      '/api/events/search?minPrice=100&maxPrice=50',
      '/api/events/search?startDate=2027-09-01&endDate=2027-08-01',
      '/api/events/search?minPrice=-10',
      '/api/events/search?startDate=not-a-date',
      '/api/events/search?unknownParam=1',
    ];

    for (const url of invalidQueries) {
      const res = await customerAgent.get(url);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    }
  });

  it('retrieves single active event details by ID and rejects soft-deleted/missing/malformed IDs', async () => {
    const { concert, deleted } = await seedCatalog();
    const { agent: customerAgent } = await registerUserAgent(app);

    const detailRes = await customerAgent.get(`/api/events/${concert.id}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.event).toMatchObject({
      id: concert.id,
      eventCode: 'CONC-01',
      ticketPrice: '45.50',
    });

    expect((await customerAgent.get(`/api/events/${deleted.id}`)).status).toBe(404);
    expect(
      (await customerAgent.get('/api/events/11111111-1111-4111-8111-111111111111')).status,
    ).toBe(404);
    expect((await customerAgent.get('/api/events/not-a-uuid')).status).toBe(400);
  });
});
