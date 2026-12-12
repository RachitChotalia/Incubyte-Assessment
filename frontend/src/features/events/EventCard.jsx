import Badge from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';
import {
  formatCategoryLabel,
  formatEventDateTime,
  formatTicketPrice,
  hasEventStarted,
} from './filterUtils.js';

function getAvailabilityBadge(seatsAvailable, started) {
  if (started) {
    return { variant: 'warning', label: 'Event Started' };
  }
  if (seatsAvailable <= 0) {
    return { variant: 'danger', label: 'Sold Out' };
  }
  if (seatsAvailable <= 10) {
    return { variant: 'warning', label: `${seatsAvailable} seats available (Low)` };
  }
  return { variant: 'success', label: `${seatsAvailable} seats available` };
}

/**
 * Displays a single event summary card with pricing, schedule, seat status, and Book CTA.
 */
export default function EventCard({ event, onBook }) {
  const started = hasEventStarted(event.dateTime);
  const soldOut = event.seatsAvailable <= 0;
  const isDisabled = started || soldOut;
  const status = getAvailabilityBadge(event.seatsAvailable, started);
  const titleId = `event-title-${event.id}`;

  return (
    <article
      aria-labelledby={titleId}
      className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md"
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Badge variant="info">{formatCategoryLabel(event.category)}</Badge>
            <span className="font-mono text-xs text-slate-500">{event.eventCode}</span>
          </div>
          <Badge variant={status.variant}>{status.label}</Badge>
        </div>

        <h2 id={titleId} className="mt-3 text-lg font-semibold text-slate-900">
          {event.name}
        </h2>

        <dl className="mt-3 space-y-1.5 text-sm text-slate-600">
          <div className="flex items-start justify-between gap-2">
            <dt className="font-medium text-slate-500">Venue</dt>
            <dd className="text-right text-slate-800">{event.venue}</dd>
          </div>
          <div className="flex items-start justify-between gap-2">
            <dt className="font-medium text-slate-500">Date &amp; Time</dt>
            <dd className="text-right text-slate-800">{formatEventDateTime(event.dateTime)}</dd>
          </div>
        </dl>
      </div>

      <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
        <div>
          <span className="block text-xs text-slate-500">Ticket Price</span>
          <span className="text-xl font-bold text-slate-900">
            {formatTicketPrice(event.ticketPrice)}
          </span>
        </div>

        <Button
          type="button"
          disabled={isDisabled}
          onClick={() => onBook?.(event)}
        >
          Book Tickets
        </Button>
      </div>
    </article>
  );
}
