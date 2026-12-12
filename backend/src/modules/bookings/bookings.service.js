import { Prisma } from '@prisma/client';
import { ConflictError } from '../../errors/AppError.js';
import { formatEvent } from '../events/events.service.js';
import { createBookingsRepository } from './bookings.repository.js';

export function formatBooking(booking) {
  return {
    id: booking.id,
    userId: booking.userId,
    eventId: booking.eventId,
    tickets: booking.tickets,
    unitPrice: new Prisma.Decimal(booking.unitPrice).toFixed(2),
    totalPrice: new Prisma.Decimal(booking.totalPrice).toFixed(2),
    status: booking.status,
    bookedAt: new Date(booking.bookedAt).toISOString(),
    cancelledAt: booking.cancelledAt ? new Date(booking.cancelledAt).toISOString() : null,
    ...(booking.event
      ? {
          event: {
            ...formatEvent(booking.event),
            isDeleted: Boolean(booking.event.deletedAt),
          },
        }
      : {}),
  };
}

function assertIdempotencyMatches(existing, { eventId, tickets }) {
  if (existing.eventId !== eventId || existing.tickets !== tickets) {
    throw new ConflictError('Idempotency key already used for a different booking request');
  }
}

export function createBookingsService({
  bookingsRepository = createBookingsRepository(),
} = {}) {
  return {
    async bookTickets({ userId, eventId, tickets, idempotencyKey = null }) {
      if (idempotencyKey) {
        const existing = await bookingsRepository.findByIdempotencyKey(
          userId,
          idempotencyKey,
        );
        if (existing) {
          assertIdempotencyMatches(existing, { eventId, tickets });
          return { booking: formatBooking(existing), isReplay: true };
        }
      }

      try {
        const created = await bookingsRepository.bookTicketsTransaction({
          userId,
          eventId,
          tickets,
          idempotencyKey,
        });
        return { booking: formatBooking(created), isReplay: false };
      } catch (err) {
        if (err?.code === 'P2002' && idempotencyKey) {
          const existing = await bookingsRepository.findByIdempotencyKey(
            userId,
            idempotencyKey,
          );
          if (existing) {
            assertIdempotencyMatches(existing, { eventId, tickets });
            return { booking: formatBooking(existing), isReplay: true };
          }
        }
        throw err;
      }
    },

    async getMyBookings(userId) {
      const bookings = await bookingsRepository.findByUserId(userId);
      return bookings.map(formatBooking);
    },

    async cancelBooking({ bookingId, userId }) {
      const cancelled = await bookingsRepository.cancelBookingTransaction({
        bookingId,
        userId,
      });
      return formatBooking(cancelled);
    },
  };
}
