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

    async listMine(req, res) {
      const bookings = await bookingsService.getMyBookings(req.user.id);
      return res.status(200).json({ bookings });
    },

    async cancel(req, res) {
      const booking = await bookingsService.cancelBooking({
        bookingId: req.validated.params.id,
        userId: req.user.id,
      });

      return res.status(200).json({ booking });
    },
  };
}
