import { Prisma } from '@prisma/client';
import { getPrismaClient } from '../../config/db.js';
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
} from '../../errors/AppError.js';

export function createBookingsRepository(prisma = getPrismaClient()) {
  return {
    findByIdempotencyKey(userId, idempotencyKey) {
      return prisma.booking.findUnique({
        where: {
          userId_idempotencyKey: {
            userId,
            idempotencyKey,
          },
        },
        include: {
          event: true,
        },
      });
    },

    bookTicketsTransaction({ userId, eventId, tickets, idempotencyKey }) {
      return prisma.$transaction(async (tx) => {
        const updatedEvents = await tx.$queryRaw`
          UPDATE "events"
          SET "seats_available" = "seats_available" - ${tickets},
              "updated_at" = NOW()
          WHERE "id" = ${eventId}::uuid
            AND "deleted_at" IS NULL
            AND "date_time" > NOW()
            AND "seats_available" >= ${tickets}
          RETURNING
            "id",
            "event_code" AS "eventCode",
            "name",
            "venue",
            "category",
            "date_time" AS "dateTime",
            "ticket_price" AS "ticketPrice",
            "seats_available" AS "seatsAvailable",
            "created_at" AS "createdAt",
            "updated_at" AS "updatedAt"
        `;

        if (updatedEvents.length === 0) {
          const [statusRow] = await tx.$queryRaw`
            SELECT
              "deleted_at" AS "deletedAt",
              ("date_time" <= NOW()) AS "isPast",
              "seats_available" AS "seatsAvailable"
            FROM "events"
            WHERE "id" = ${eventId}::uuid
          `;

          if (!statusRow || statusRow.deletedAt !== null) {
            throw new NotFoundError('Event not found');
          }

          if (statusRow.isPast) {
            throw new BadRequestError(
              'Cannot book tickets for an event that has already started',
            );
          }

          throw new ConflictError('Not enough seats available');
        }

        const updatedEvent = updatedEvents[0];
        const unitPrice = new Prisma.Decimal(updatedEvent.ticketPrice);
        const totalPrice = unitPrice.mul(tickets);

        const booking = await tx.booking.create({
          data: {
            userId,
            eventId,
            tickets,
            unitPrice,
            totalPrice,
            status: 'CONFIRMED',
            ...(idempotencyKey ? { idempotencyKey } : {}),
          },
        });

        return {
          ...booking,
          event: updatedEvent,
        };
      });
    },
  };
}
