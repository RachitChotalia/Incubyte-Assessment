import { getPrismaClient } from '../../config/db.js';

export function createEventsRepository(prisma = getPrismaClient()) {
  return {
    findMany({ includePast = false, filters = {} } = {}) {
      const now = new Date();
      const dateTimeFilter = {
        ...(!includePast ? { gt: now } : {}),
        ...(filters.startDate ? { gte: filters.startDate } : {}),
        ...(filters.endDate ? { lte: filters.endDate } : {}),
      };

      const ticketPriceFilter = {
        ...(filters.minPrice !== undefined ? { gte: filters.minPrice } : {}),
        ...(filters.maxPrice !== undefined ? { lte: filters.maxPrice } : {}),
      };

      return prisma.event.findMany({
        where: {
          deletedAt: null,
          ...(Object.keys(dateTimeFilter).length > 0 ? { dateTime: dateTimeFilter } : {}),
          ...(Object.keys(ticketPriceFilter).length > 0 ? { ticketPrice: ticketPriceFilter } : {}),
          ...(filters.name ? { name: { contains: filters.name, mode: 'insensitive' } } : {}),
          ...(filters.venue ? { venue: { contains: filters.venue, mode: 'insensitive' } } : {}),
          ...(filters.category
            ? { category: { equals: filters.category, mode: 'insensitive' } }
            : {}),
          ...(filters.q
            ? {
                OR: [
                  { name: { contains: filters.q, mode: 'insensitive' } },
                  { venue: { contains: filters.q, mode: 'insensitive' } },
                  { eventCode: { contains: filters.q, mode: 'insensitive' } },
                ],
              }
            : {}),
        },
        orderBy: { dateTime: 'asc' },
      });
    },

    findActiveById(id) {
      return prisma.event.findFirst({
        where: {
          id,
          deletedAt: null,
        },
      });
    },

    findByEventCodeInsensitive(eventCode, { excludeId } = {}) {
      return prisma.event.findFirst({
        where: {
          eventCode: {
            equals: eventCode,
            mode: 'insensitive',
          },
          ...(excludeId ? { id: { not: excludeId } } : {}),
        },
      });
    },

    create(data) {
      return prisma.event.create({ data });
    },

    updateActiveById(id, data) {
      return prisma.event.update({
        where: {
          id,
          deletedAt: null,
        },
        data,
      });
    },

    softDeleteById(id) {
      return prisma.event.update({
        where: {
          id,
          deletedAt: null,
        },
        data: {
          deletedAt: new Date(),
        },
      });
    },

    async addSeatsAtomic(id, seats) {
      const rows = await prisma.$queryRaw`
        UPDATE "events"
        SET "seats_available" = "seats_available" + ${seats},
            "updated_at" = NOW()
        WHERE "id" = ${id}::uuid
          AND "deleted_at" IS NULL
        RETURNING
          "id",
          "event_code" AS "eventCode",
          "name",
          "venue",
          "category",
          "date_time" AS "dateTime",
          "ticket_price" AS "ticketPrice",
          "seats_available" AS "seatsAvailable",
          "deleted_at" AS "deletedAt",
          "created_at" AS "createdAt",
          "updated_at" AS "updatedAt"
      `;

      return rows[0] ?? null;
    },
  };
}
