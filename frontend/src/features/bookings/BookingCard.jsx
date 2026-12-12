import Badge from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';
import {
  formatEventDateTime,
  formatTicketPrice,
  hasEventStarted,
} from '../events/filterUtils.js';

/**
 * Displays a user's booking record with historical pricing and pre-start cancellation action.
 */
export default function BookingCard({ booking, onRequestCancel }) {
  const event = booking.event;
  const isCancelled = booking.status === 'CANCELLED';
  const isEventRemoved = Boolean(event?.isDeleted);
  const eventStarted = event?.dateTime ? hasEventStarted(event.dateTime) : false;
  const canCancel = !isCancelled && Boolean(event) && !eventStarted;
  const titleId = `booking-title-${booking.id}`;

  return (
    <article
      aria-labelledby={titleId}
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={isCancelled ? 'danger' : 'success'}>{booking.status}</Badge>
            {event?.eventCode && (
              <span className="font-mono text-xs text-slate-500">{event.eventCode}</span>
            )}
            {isEventRemoved && <Badge variant="warning">Event Removed</Badge>}
            {!isCancelled && eventStarted && <Badge variant="warning">Event Started</Badge>}
          </div>
          <h2 id={titleId} className="mt-2 text-lg font-semibold text-slate-900">
            {event?.name || 'Event'}
          </h2>
          {event?.venue && <p className="text-sm text-slate-600">{event.venue}</p>}
        </div>

        <div className="text-right">
          <span className="block text-xs text-slate-500">Total Paid</span>
          <span className="text-xl font-bold text-slate-900">
            {formatTicketPrice(booking.totalPrice)}
          </span>
        </div>
      </div>

      <dl className="mt-4 grid grid-cols-1 gap-2 border-t border-slate-100 pt-4 text-sm text-slate-600 sm:grid-cols-3">
        <div>
          <dt className="text-xs font-medium text-slate-500">Tickets</dt>
          <dd className="text-slate-800">
            {booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'} (
            {formatTicketPrice(booking.unitPrice)} each)
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-slate-500">Event Date</dt>
          <dd className="text-slate-800">
            {event?.dateTime ? formatEventDateTime(event.dateTime) : '—'}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-slate-500">
            {isCancelled ? 'Cancelled At' : 'Booked At'}
          </dt>
          <dd className="text-slate-800">
            {formatEventDateTime(isCancelled ? booking.cancelledAt || booking.bookedAt : booking.bookedAt)}
          </dd>
        </div>
      </dl>

      {canCancel && (
        <div className="mt-4 flex justify-end border-t border-slate-100 pt-4">
          <Button
            type="button"
            variant="danger"
            size="sm"
            onClick={() => onRequestCancel?.(booking)}
          >
            Cancel Booking
          </Button>
        </div>
      )}
    </article>
  );
}
