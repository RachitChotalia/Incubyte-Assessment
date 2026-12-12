import { extractIdempotencyKey } from './bookings.validation.js';

export function createBookingsController({ bookingsService }) {
  return {
    async book(req, res) {
      const idempotencyKey = extractIdempotencyKey(req.get('idempotency-key'));
      const { booking, isReplay } = await bookingsService.bookTickets({
        userId: req.user.id,
        eventId: req.validated.params.id,
        tickets: req.validated.body.tickets,
        idempotencyKey,
      });

      return res.status(isReplay ? 200 : 201).json({ booking });
    },
  };
}
