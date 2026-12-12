import { motion, useMotionValue, useReducedMotion, useSpring } from 'motion/react';
import { Link } from 'react-router-dom';
import Badge from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';
import {
  ArrowUpRightIcon,
  CalendarIcon,
  ClockIcon,
  MapPinIcon,
  TicketIcon,
} from '../../components/ui/Icons.jsx';
import { WEIGHTED_SPRING, trackPointerSheen } from '../../lib/motion.js';
import { getCategoryTheme } from '../events/categoryTheme.js';
import {
  formatCategoryLabel,
  formatEventDateTime,
  formatTicketPrice,
  hasEventStarted,
} from '../events/filterUtils.js';

/**
 * Generates a deterministic decorative 7x7 monochrome stub matrix for a booking ID.
 */
function buildStubMatrix(seedString) {
  const seed = String(seedString || 'FOYER-PASS');
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  const cells = [];
  for (let row = 0; row < 7; row += 1) {
    for (let col = 0; col < 7; col += 1) {
      const inTopLeftFinder = row < 3 && col < 3;
      const inTopRightFinder = row < 3 && col > 3;
      const inBottomLeftFinder = row > 3 && col < 3;

      let filled = false;
      if (inTopLeftFinder || inTopRightFinder || inBottomLeftFinder) {
        const localR = row > 3 ? row - 4 : row;
        const localC = col > 3 ? col - 4 : col;
        filled =
          localR === 0 || localR === 2 || localC === 0 || localC === 2 || (localR === 1 && localC === 1);
      } else {
        const bit = (row * 7 + col) % 31;
        filled = ((hash >>> bit) ^ (row + col)) % 2 === 1;
      }

      if (filled) {
        cells.push({ x: col, y: row });
      }
    }
  }
  return cells;
}

/**
 * Displays a user's booking record as a physical 3D-tilting FOYER theatre pass stub.
 */
export default function BookingCard({ booking, onRequestCancel }) {
  const event = booking.event;
  const isCancelled = booking.status === 'CANCELLED';
  const isEventRemoved = Boolean(event?.isDeleted);
  const eventStarted = event?.dateTime ? hasEventStarted(event.dateTime) : false;
  const canCancel = !isCancelled && Boolean(event) && !eventStarted;
  const titleId = `booking-title-${booking.id}`;

  const theme = getCategoryTheme(event?.category);
  const CategoryIcon = theme.Icon;
  const shouldReduceMotion = useReducedMotion();

  const rawRotateX = useMotionValue(0);
  const rawRotateY = useMotionValue(0);
  const rotateX = useSpring(rawRotateX, WEIGHTED_SPRING);
  const rotateY = useSpring(rawRotateY, WEIGHTED_SPRING);

  function handleMouseMove(mouseEvent) {
    trackPointerSheen(mouseEvent);
    if (shouldReduceMotion) return;

    const rect = mouseEvent.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const nx = (mouseEvent.clientX - rect.left) / rect.width - 0.5;
    const ny = (mouseEvent.clientY - rect.top) / rect.height - 0.5;

    rawRotateY.set(Math.max(-5, Math.min(5, nx * 10)));
    rawRotateX.set(Math.max(-5, Math.min(5, -ny * 10)));
  }

  function handleMouseLeave() {
    rawRotateX.set(0);
    rawRotateY.set(0);
  }

  const serialCode = `PASS · #${String(booking.id || 'FOYER').slice(-6).toUpperCase()}`;
  const matrixCells = buildStubMatrix(`${booking.id}-${event?.eventCode || 'FOY'}`);

  const stubValidityLabel = isCancelled
    ? 'ADMISSION VOID'
    : isEventRemoved
      ? 'EVENT ARCHIVED'
      : eventStarted
        ? 'ARCHIVED PASS'
        : 'VALID ENTRY';

  const stubValidityTone = isCancelled
    ? 'text-[#FF8A80]'
    : eventStarted || isEventRemoved
      ? 'text-[#A19A8E]'
      : 'text-[#4ADE80]';

  const leftBarColor = isCancelled
    ? '#EF5350'
    : eventStarted || isEventRemoved
      ? '#A19A8E'
      : theme.stageAccent;

  return (
    <div className="[perspective:1200px]">
      <motion.article
        aria-labelledby={titleId}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        style={
          shouldReduceMotion
            ? undefined
            : {
                rotateX,
                rotateY,
                transformStyle: 'preserve-3d',
              }
        }
        className={`foyer-sheen group relative overflow-hidden rounded-2xl border transition-colors ${
          isCancelled
            ? 'border-[#EF5350]/25 bg-[#161412]/80 hover:border-[#EF5350]/45'
            : 'border-[rgba(243,239,230,0.16)] bg-[#161412] hover:border-[#F09D2B]/45'
        } shadow-xl shadow-black/50`}
      >
        <div
          aria-hidden="true"
          className="absolute inset-y-0 left-0 z-10 w-1.5"
          style={{ backgroundColor: leftBarColor }}
        />

        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Primary Pass Body */}
          <div className="p-6 pl-7 sm:p-7 sm:pl-8 lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge
                  variant={isCancelled ? 'danger' : 'success'}
                  className="font-mono text-[11px] uppercase tracking-[0.14em]"
                >
                  {booking.status}
                </Badge>

                {event?.category && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-[rgba(243,239,230,0.14)] bg-[#0C0B0A] px-2.5 py-0.5 font-mono text-[11px] uppercase tracking-wider text-[#C6C0B4]">
                    <CategoryIcon className={`h-3 w-3 ${theme.iconClass}`} />
                    {formatCategoryLabel(event.category)}
                  </span>
                )}

                {event?.eventCode && (
                  <span className="font-mono-tabular text-xs font-medium text-[#A19A8E]">
                    {event.eventCode}
                  </span>
                )}

                {isEventRemoved && <Badge variant="warning">Event Removed</Badge>}
                {!isCancelled && eventStarted && <Badge variant="warning">Event Started</Badge>}
              </div>

              <span className="font-mono-tabular text-[11px] tracking-[0.16em] text-[#A19A8E]">
                {serialCode}
              </span>
            </div>

            <div className="mt-4">
              <h2
                id={titleId}
                className={`font-display text-xl font-bold tracking-tight sm:text-2xl ${
                  isCancelled ? 'text-[#C6C0B4] line-through decoration-[#EF5350]/50' : 'text-[#F3EFE6]'
                }`}
              >
                {event?.name || 'Event'}
              </h2>
              {event?.venue && (
                <p className="mt-1.5 flex items-center gap-1.5 text-sm text-[#C6C0B4]">
                  <MapPinIcon className="h-3.5 w-3.5 shrink-0 text-[#F09D2B]" />
                  <span>{event.venue}</span>
                </p>
              )}
            </div>

            <dl className="mt-6 grid grid-cols-1 gap-4 border-t border-[rgba(243,239,230,0.10)] pt-5 text-sm sm:grid-cols-3">
              <div className="flex items-start gap-2.5">
                <TicketIcon className="mt-0.5 h-4 w-4 shrink-0 text-[#F09D2B]" />
                <div>
                  <dt className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-[#A19A8E]">
                    Tickets
                  </dt>
                  <dd className="mt-1 font-medium text-[#F3EFE6]">
                    {booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'} (
                    {formatTicketPrice(booking.unitPrice)} each)
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <CalendarIcon className="mt-0.5 h-4 w-4 shrink-0 text-[#A19A8E]" />
                <div>
                  <dt className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-[#A19A8E]">
                    Event Date
                  </dt>
                  <dd className="mt-1 font-mono-tabular text-xs text-[#C6C0B4]">
                    {event?.dateTime ? formatEventDateTime(event.dateTime) : '—'}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <ClockIcon className="mt-0.5 h-4 w-4 shrink-0 text-[#A19A8E]" />
                <div>
                  <dt className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-[#A19A8E]">
                    {isCancelled ? 'Cancelled At' : 'Booked At'}
                  </dt>
                  <dd className="mt-1 font-mono-tabular text-xs text-[#C6C0B4]">
                    {formatEventDateTime(
                      isCancelled ? booking.cancelledAt || booking.bookedAt : booking.bookedAt,
                    )}
                  </dd>
                </div>
              </div>
            </dl>
          </div>

          {/* Tear-Off Perforation Stub */}
          <div className="relative flex flex-col justify-between gap-5 border-t border-dashed border-[rgba(243,239,230,0.20)] bg-[#100E0C]/85 p-6 sm:p-7 lg:col-span-4 lg:border-l lg:border-t-0">
            {/* Desktop vertical seam semicircular die-cut notches */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -left-3 -top-3 hidden h-6 w-6 rounded-full border border-[rgba(243,239,230,0.16)] bg-[#0C0B0A] lg:block"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-3 -left-3 hidden h-6 w-6 rounded-full border border-[rgba(243,239,230,0.16)] bg-[#0C0B0A] lg:block"
            />

            {/* Mobile horizontal seam semicircular die-cut notches */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -left-3 -top-3 h-6 w-6 rounded-full border border-[rgba(243,239,230,0.16)] bg-[#0C0B0A] lg:hidden"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -right-3 -top-3 h-6 w-6 rounded-full border border-[rgba(243,239,230,0.16)] bg-[#0C0B0A] lg:hidden"
            />

            <div className="flex items-start justify-between gap-4">
              <div>
                <p className={`font-mono text-[11px] font-semibold tracking-[0.16em] ${stubValidityTone}`}>
                  {stubValidityLabel}
                </p>
                <span className="mt-2 block font-mono text-[10px] uppercase tracking-[0.16em] text-[#A19A8E]">
                  Total Paid
                </span>
                <span className="mt-0.5 block font-mono-tabular text-2xl font-bold tracking-tight text-[#F3EFE6]">
                  {formatTicketPrice(booking.totalPrice)}
                </span>
              </div>

              <div className="shrink-0 rounded-lg border border-[rgba(243,239,230,0.18)] bg-[#0C0B0A] p-2">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 7 7"
                  className="h-12 w-12 text-[#F3EFE6]"
                  shapeRendering="crispEdges"
                >
                  {matrixCells.map((cell) => (
                    <rect
                      key={`${cell.x}-${cell.y}`}
                      x={cell.x}
                      y={cell.y}
                      width="1"
                      height="1"
                      fill="currentColor"
                    />
                  ))}
                </svg>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[rgba(243,239,230,0.10)] pt-4">
              {!isEventRemoved && event?.id ? (
                <Link
                  to={`/events/${event.id}`}
                  className="inline-flex items-center gap-1 font-mono text-xs font-medium text-[#C6C0B4] transition-colors hover:text-[#F09D2B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F09D2B]"
                >
                  <span>Event Dossier</span>
                  <ArrowUpRightIcon className="h-3.5 w-3.5" />
                </Link>
              ) : (
                <span className="font-mono text-[11px] text-[#A19A8E]">Historical Record</span>
              )}

              {canCancel && (
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  onClick={() => onRequestCancel?.(booking)}
                >
                  Cancel Booking
                </Button>
              )}
            </div>
          </div>
        </div>
      </motion.article>
    </div>
  );
}
