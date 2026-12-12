import { useState } from 'react';
import { Link } from 'react-router-dom';
import Badge from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';
import {
  ArrowUpRightIcon,
  CalendarIcon,
  CheckCircleIcon,
  ClockIcon,
  FlameIcon,
  MapPinIcon,
  ShieldCheckIcon,
  TicketIcon,
} from '../../components/ui/Icons.jsx';
import MagneticButton from '../../components/ui/MagneticButton.jsx';
import { applyStageAmbientRgb } from '../../lib/ambientSampler.js';
import FoyerPoster from './FoyerPoster.jsx';
import { getCategoryTheme } from './categoryTheme.js';
import {
  formatCategoryLabel,
  formatEventDateTime,
  formatTicketPrice,
  hasEventStarted,
} from './filterUtils.js';

function getDetailStatus(seatsAvailable, started) {
  if (started) return { variant: 'warning', label: 'Event Started' };
  if (seatsAvailable <= 0) return { variant: 'danger', label: 'Sold Out' };
  if (seatsAvailable <= 10) {
    return { variant: 'warning', label: `${seatsAvailable} seats available (Low)` };
  }
  return { variant: 'success', label: `${seatsAvailable} seats available` };
}

function getUrgencyTag(seatsAvailable, started) {
  if (started) {
    return { text: 'DOORS CLOSED', toneClass: 'text-[#F7B14A] border-[#F09D2B]/35 bg-[#F09D2B]/12' };
  }
  if (seatsAvailable <= 0) {
    return { text: 'SOLD OUT', toneClass: 'text-[#FF8A80] border-[#EF5350]/35 bg-[#EF5350]/12' };
  }
  if (seatsAvailable <= 20) {
    return { text: 'SELLING FAST', toneClass: 'text-[#F7B14A] border-[#F09D2B]/40 bg-[#F09D2B]/14' };
  }
  return { text: 'OPEN ALLOCATION', toneClass: 'text-[#4ADE80] border-[#4ADE80]/30 bg-[#4ADE80]/10' };
}

function computeCapacityPercent(seatsAvailable) {
  if (seatsAvailable <= 0) return 0;
  return Math.min(100, Math.max(6, Math.round((seatsAvailable / 150) * 100)));
}

/**
 * Shared Widescreen Split-Architecture Event Details Dossier & Sticky Booking Dock.
 */
export default function EventDossierContent({
  event,
  onBook,
  onClose,
  compact = false,
  showPageTitle = false,
  showFullPageLink = false,
}) {
  const [ambientRgb, setAmbientRgb] = useState('240, 157, 43');

  if (!event) return null;

  const started = hasEventStarted(event.dateTime);
  const soldOut = event.seatsAvailable <= 0;
  const isDisabled = started || soldOut;
  const status = getDetailStatus(event.seatsAvailable, started);
  const urgency = getUrgencyTag(event.seatsAvailable, started);
  const capacityPercent = computeCapacityPercent(event.seatsAvailable);
  const theme = getCategoryTheme(event.category);
  const CategoryIcon = theme.Icon;

  return (
    <div className={compact ? 'space-y-4' : 'space-y-6'}>
      {/* Full-bleed Atmospheric Stage Header */}
      <div
        className={`overflow-hidden rounded-2xl border border-[rgba(243,239,230,0.16)] ${
          compact ? 'p-2.5 sm:p-3' : 'p-3 sm:p-4'
        }`}
        style={{
          background: `radial-gradient(ellipse 85% 90% at 50% 0%, rgba(${ambientRgb}, 0.28), #0C0B0A 78%)`,
        }}
      >
        <div className="group overflow-hidden rounded-xl border border-[rgba(243,239,230,0.14)]">
          <FoyerPoster
            event={event}
            variant="modal"
            className={compact ? 'h-36 w-full sm:h-44 lg:h-48' : 'h-52 w-full sm:h-64 lg:h-72'}
            onAmbientRgb={(rgb) => {
              setAmbientRgb(rgb);
              applyStageAmbientRgb(rgb);
            }}
          />
        </div>

        <div className={`${compact ? 'mt-3' : 'mt-4'} flex flex-wrap items-center justify-between gap-3 px-1`}>
          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${theme.pillClass}`}
            >
              <CategoryIcon className={`h-3.5 w-3.5 ${theme.iconClass}`} />
              <span>{formatCategoryLabel(event.category)}</span>
            </span>
            <span className="font-mono-tabular text-xs font-medium text-[#A19A8E]">
              Pass ID: {event.eventCode}
            </span>
          </div>
          <Badge variant={status.variant}>{status.label}</Badge>
        </div>

        {showPageTitle && (
          <div className="mt-4 px-1 pb-1">
            <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#F3EFE6] sm:text-5xl">
              {event.name}
            </h1>
            <p className="mt-1 font-serif-editorial text-xl italic text-[#C6C0B4]">
              {theme.subtitle}
            </p>
          </div>
        )}
      </div>

      {/* Balanced Two-Column Desktop Body */}
      <div className={`grid grid-cols-1 items-start ${compact ? 'gap-4 lg:grid-cols-12' : 'gap-6 lg:grid-cols-12'}`}>
        {/* Left Column: Editorial Programme & Venue Details */}
        <div className="space-y-4 lg:col-span-7">
          <div className="rounded-2xl border border-[rgba(243,239,230,0.12)] bg-[#161412] p-5 sm:p-6">
            <p className="font-mono-tabular text-[11px] font-medium uppercase tracking-[0.18em] text-[#F09D2B]">
              Programme Overview
            </p>
            <p className="mt-2.5 text-sm leading-relaxed text-[#C6C0B4]">
              Verified box office listing under{' '}
              <span className="font-semibold text-[#F3EFE6]">
                {formatCategoryLabel(event.category)}
              </span>{' '}
              programming ({theme.subtitle}). Admission grants guaranteed seat allocation under pass
              code <span className="font-mono-tabular text-[#F3EFE6]">{event.eventCode}</span> with
              real-time capacity protection.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-[rgba(243,239,230,0.12)] bg-[#161412] p-5">
              <div className="flex items-start gap-2.5">
                <MapPinIcon className="mt-0.5 h-4 w-4 shrink-0 text-[#F09D2B]" />
                <div>
                  <p className="font-mono-tabular text-[11px] font-medium uppercase tracking-wider text-[#A19A8E]">
                    Venue &amp; Stage
                  </p>
                  <p className="mt-1.5 text-sm font-semibold text-[#F3EFE6]">{event.venue}</p>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-[rgba(243,239,230,0.12)] bg-[#161412] p-5">
              <div className="flex items-start gap-2.5">
                <CalendarIcon className="mt-0.5 h-4 w-4 shrink-0 text-[#F09D2B]" />
                <div>
                  <p className="font-mono-tabular text-[11px] font-medium uppercase tracking-wider text-[#A19A8E]">
                    Schedule &amp; Doors
                  </p>
                  <p className="mt-1.5 font-mono-tabular text-sm font-medium text-[#F3EFE6]">
                    {formatEventDateTime(event.dateTime)}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[rgba(243,239,230,0.12)] bg-[#161412] p-5 sm:p-6">
            <p className="font-mono-tabular text-[11px] font-medium uppercase tracking-[0.18em] text-[#A19A8E]">
              Box Office Standards
            </p>
            <ul className="mt-3.5 space-y-2.5 text-sm text-[#C6C0B4]">
              <li className="flex items-center gap-2.5">
                <CheckCircleIcon className="h-4 w-4 shrink-0 text-[#4ADE80]" />
                <span>Transactional seat reservation locks inventory immediately</span>
              </li>
              <li className="flex items-center gap-2.5">
                <ShieldCheckIcon className="h-4 w-4 shrink-0 text-[#F09D2B]" />
                <span>Idempotent booking key prevents duplicate accidental charges</span>
              </li>
              <li className="flex items-center gap-2.5">
                <ClockIcon className="h-4 w-4 shrink-0 text-[#C6C0B4]" />
                <span>Self-service cancellation available anytime prior to event start</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Right Column: Persistent Sticky Booking Dock */}
        <aside
          aria-label="Booking dock"
          className={`rounded-2xl border border-[rgba(243,239,230,0.18)] bg-[#1F1C18] shadow-2xl shadow-black/60 lg:sticky lg:col-span-5 ${
            compact ? 'p-4 sm:p-5 lg:top-0' : 'p-5 sm:p-6 lg:top-24'
          }`}
        >
          <div className="flex items-center justify-between gap-2 border-b border-[rgba(243,239,230,0.10)] pb-4">
            <span className="font-mono-tabular text-[11px] font-medium uppercase tracking-[0.18em] text-[#A19A8E]">
              Booking Dock
            </span>
            <span
              className={`font-mono-tabular inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-widest ${urgency.toneClass}`}
            >
              {event.seatsAvailable > 0 && event.seatsAvailable <= 20 && !started && (
                <FlameIcon className="h-3 w-3" />
              )}
              <span>{urgency.text}</span>
            </span>
          </div>

          <div className="mt-4 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#C6C0B4]">Live Seat Allocation</span>
              <span className="font-mono-tabular font-medium text-[#F3EFE6]">
                {event.seatsAvailable} remaining
              </span>
            </div>
            <div
              role="progressbar"
              aria-label="Available seat allocation"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={capacityPercent}
              className="h-2 w-full overflow-hidden rounded-full bg-[#0C0B0A]"
            >
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  soldOut || started
                    ? 'bg-[#EF5350]'
                    : event.seatsAvailable <= 20
                      ? 'bg-[#F09D2B]'
                      : 'bg-[#4ADE80]'
                }`}
                style={{ width: `${capacityPercent}%` }}
              />
            </div>
          </div>

          <dl className="mt-5 space-y-2.5 border-y border-[rgba(243,239,230,0.10)] py-4 text-sm">
            <div className="flex items-baseline justify-between">
              <dt className="text-[#A19A8E]">Ticket Admission</dt>
              <dd className="font-mono-tabular text-xl font-medium text-[#F3EFE6]">
                {formatTicketPrice(event.ticketPrice)}
              </dd>
            </div>
            <div className="flex items-baseline justify-between text-xs">
              <dt className="text-[#A19A8E]">Service Fee</dt>
              <dd className="font-mono-tabular text-[#4ADE80]">₹0.00</dd>
            </div>
            <div className="flex items-baseline justify-between text-xs">
              <dt className="text-[#A19A8E]">Confirmation</dt>
              <dd className="font-mono-tabular text-[#C6C0B4]">Instant Pass</dd>
            </div>
          </dl>

          <div className="mt-5 space-y-3">
            <MagneticButton
              type="button"
              disabled={isDisabled}
              onClick={() => onBook?.(event)}
              className="w-full"
            >
              <TicketIcon className="h-4 w-4" />
              <span>Book Tickets</span>
            </MagneticButton>

            {showFullPageLink && (
              <Link
                to={`/events/${event.id}`}
                onClick={() => onClose?.()}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[rgba(243,239,230,0.16)] bg-[#161412] px-4 py-2 text-xs font-semibold text-[#C6C0B4] transition-colors hover:border-[#F09D2B] hover:text-[#F3EFE6]"
              >
                <span>Open Full Page</span>
                <ArrowUpRightIcon className="h-3.5 w-3.5" />
              </Link>
            )}

            {onClose && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onClose}
                className="w-full"
              >
                Close
              </Button>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
