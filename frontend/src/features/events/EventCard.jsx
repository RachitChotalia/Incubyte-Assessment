import Badge from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';
import { ArrowUpRightIcon, CalendarIcon, MapPinIcon } from '../../components/ui/Icons.jsx';
import { trackPointerSheen } from '../../lib/motion.js';
import FoyerPoster from './FoyerPoster.jsx';
import { getCategoryTheme } from './categoryTheme.js';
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
 * Swiss programme timetable row or editorial poster card backed by FOYER design tokens.
 */
export default function EventCard({
  event,
  onBook,
  onInspect,
  onHoverPreview,
  variant = 'ledger',
  indexLabel,
  className = '',
}) {
  const started = hasEventStarted(event.dateTime);
  const soldOut = event.seatsAvailable <= 0;
  const isDisabled = started || soldOut;
  const status = getAvailabilityBadge(event.seatsAvailable, started);
  const theme = getCategoryTheme(event.category);
  const CategoryIcon = theme.Icon;
  const titleId = `event-title-${event.id}`;

  if (variant === 'poster') {
    return (
      <article
        aria-labelledby={titleId}
        onPointerMove={trackPointerSheen}
        className={`foyer-sheen group flex flex-col justify-between overflow-hidden rounded-xl border border-[rgba(243,239,230,0.12)] bg-[#161412] transition-colors duration-200 hover:border-[rgba(243,239,230,0.3)] hover:bg-[#1F1C18] ${className}`}
      >
        <div>
          <div className="relative overflow-hidden border-b border-[rgba(243,239,230,0.10)]">
            <FoyerPoster
              event={event}
              indexLabel={indexLabel}
              variant="card"
              className="aspect-[3/4] w-full"
            />
          </div>

          <div className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${theme.pillClass}`}
              >
                <CategoryIcon className={`h-3.5 w-3.5 ${theme.iconClass}`} />
                <span>{formatCategoryLabel(event.category)}</span>
              </span>
              <Badge variant={status.variant}>{status.label}</Badge>
            </div>

            <h3
              id={titleId}
              className="mt-3.5 line-clamp-2 font-display text-xl font-bold leading-snug tracking-tight text-[#F3EFE6]"
            >
              {event.name}
            </h3>

            <dl className="mt-4 space-y-2 text-sm text-[#C6C0B4]">
              <div className="flex items-start gap-2">
                <dt className="sr-only">Venue</dt>
                <MapPinIcon className="mt-0.5 h-4 w-4 shrink-0 text-[#F09D2B]" />
                <dd className="line-clamp-1 font-medium text-[#F3EFE6]">{event.venue}</dd>
              </div>
              <div className="flex items-start gap-2">
                <dt className="sr-only">Date &amp; Time</dt>
                <CalendarIcon className="mt-0.5 h-4 w-4 shrink-0 text-[#A19A8E]" />
                <dd className="font-mono-tabular text-xs text-[#A19A8E]">
                  {formatEventDateTime(event.dateTime)}
                </dd>
              </div>
            </dl>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-[rgba(243,239,230,0.10)] bg-[#0C0B0A]/65 px-5 py-3.5">
          <div>
            <span className="font-mono-tabular block text-[10px] font-medium uppercase tracking-[0.16em] text-[#A19A8E]">
              Admission
            </span>
            <span className="font-mono-tabular text-lg font-medium text-[#F3EFE6]">
              {formatTicketPrice(event.ticketPrice)}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onInspect?.(event)}
            >
              View Details
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={isDisabled}
              onClick={() => onBook?.(event)}
            >
              Book Tickets
            </Button>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article
      aria-labelledby={titleId}
      onPointerMove={trackPointerSheen}
      onPointerEnter={() => onHoverPreview?.(event)}
      onPointerLeave={() => onHoverPreview?.(null)}
      onFocus={() => onHoverPreview?.(event)}
      onBlur={() => onHoverPreview?.(null)}
      className={`foyer-sheen group grid grid-cols-1 items-center gap-4 border-b border-[rgba(243,239,230,0.10)] px-3 py-5 transition-colors duration-200 hover:bg-[#161412] lg:grid-cols-12 lg:px-4 ${className}`}
    >
      {/* DATE & TIME */}
      <div className="flex flex-wrap items-center gap-2 lg:col-span-3">
        <CalendarIcon className="h-3.5 w-3.5 shrink-0 text-[#F09D2B]" />
        <span className="font-mono-tabular text-xs font-medium text-[#C6C0B4]">
          {formatEventDateTime(event.dateTime)}
        </span>
      </div>

      {/* EVENT & VENUE */}
      <div className="min-w-0 lg:col-span-4">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${theme.pillClass}`}
          >
            <CategoryIcon className={`h-3 w-3 ${theme.iconClass}`} />
            <span>{formatCategoryLabel(event.category)}</span>
          </span>
          <span className="font-mono-tabular text-[11px] text-[#A19A8E]">{event.eventCode}</span>
        </div>

        <h3
          id={titleId}
          className="mt-1.5 font-display text-lg font-bold tracking-tight text-[#F3EFE6] transition-colors group-hover:text-[#F7B14A]"
        >
          {event.name}
        </h3>
        <p className="mt-0.5 flex items-center gap-1.5 text-sm text-[#A19A8E]">
          <MapPinIcon className="h-3.5 w-3.5 shrink-0 text-[#A19A8E]" />
          <span className="truncate">{event.venue}</span>
        </p>
      </div>

      {/* AVAILABILITY */}
      <div className="lg:col-span-2">
        <Badge variant={status.variant}>{status.label}</Badge>
      </div>

      {/* PRICE */}
      <div className="lg:col-span-1">
        <span className="font-mono-tabular text-base font-medium text-[#F3EFE6]">
          {formatTicketPrice(event.ticketPrice)}
        </span>
      </div>

      {/* RESERVE ACTIONS */}
      <div className="flex flex-wrap items-center gap-2 lg:col-span-2 lg:justify-end">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => onInspect?.(event)}
          aria-label={`View Details for ${event.name}`}
        >
          <span>View Details</span>
          <ArrowUpRightIcon className="h-3.5 w-3.5" />
        </Button>
        <Button
          type="button"
          size="sm"
          disabled={isDisabled}
          onClick={() => onBook?.(event)}
        >
          Book Tickets
        </Button>
      </div>
    </article>
  );
}
