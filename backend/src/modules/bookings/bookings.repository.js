import { Prisma } from '@prisma/client';
import { getPrismaClient } from '../../config/db.js';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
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
            AND "approval_status" = 'APPROVED'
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
              "approval_status" AS "approvalStatus",
              ("date_time" <= NOW()) AS "isPast",
              "seats_available" AS "seatsAvailable"
            FROM "events"
            WHERE "id" = ${eventId}::uuid
          `;

          if (!statusRow || statusRow.deletedAt !== null || statusRow.approvalStatus !== 'APPROVED') {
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

    findByUserId(userId) {
      return prisma.booking.findMany({
        where: { userId },
        include: { event: true },
        orderBy: { bookedAt: 'desc' },
      });
    },

    cancelBookingTransaction({ bookingId, userId }) {
      return prisma.$transaction(async (tx) => {
        const cancelledRows = await tx.$queryRaw`
          UPDATE "bookings" AS b
          SET "status" = 'CANCELLED',
              "cancelled_at" = NOW()
          FROM "events" AS e
          WHERE b."id" = ${bookingId}::uuid
            AND b."event_id" = e."id"
            AND b."user_id" = ${userId}::uuid
            AND b."status" = 'CONFIRMED'
            AND e."date_time" > NOW()
          RETURNING
            b."id",
            b."user_id" AS "userId",
            b."event_id" AS "eventId",
            b."tickets",
            b."unit_price" AS "unitPrice",
            b."total_price" AS "totalPrice",
            b."status",
            b."booked_at" AS "bookedAt",
            b."cancelled_at" AS "cancelledAt"
        `;

        if (cancelledRows.length === 0) {
          const [statusRow] = await tx.$queryRaw`
            SELECT
              b."user_id" AS "userId",
              b."status",
              (e."date_time" <= NOW()) AS "hasStarted"
            FROM "bookings" AS b
            JOIN "events" AS e ON e."id" = b."event_id"
            WHERE b."id" = ${bookingId}::uuid
          `;

          if (!statusRow) {
            throw new NotFoundError('Booking not found');
          }

          if (statusRow.userId !== userId) {
            throw new ForbiddenError('You can only cancel your own bookings');
          }

          if (statusRow.status === 'CANCELLED') {
            throw new ConflictError('Booking is already cancelled');
          }

          throw new BadRequestError(
            'Cannot cancel booking after the event has started',
          );
        }

        const cancelled = cancelledRows[0];

        const restoredEvents = await tx.$queryRaw`
          UPDATE "events"
          SET "seats_available" = "seats_available" + ${cancelled.tickets},
              "updated_at" = NOW()
          WHERE "id" = ${cancelled.eventId}::uuid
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

        return {
          ...cancelled,
          event: restoredEvents[0],
        };
      });
    },
  };
}
