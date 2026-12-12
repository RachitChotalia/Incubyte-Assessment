import { useEffect, useRef, useState } from 'react';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import {
  CalendarIcon,
  MapPinIcon,
  MinusIcon,
  PlusIcon,
  ShieldCheckIcon,
  TicketIcon,
} from '../../components/ui/Icons.jsx';
import MagneticButton from '../../components/ui/MagneticButton.jsx';
import Modal from '../../components/ui/Modal.jsx';
import RollingNumber from '../../components/ui/RollingNumber.jsx';
import { normalizeApiError } from '../../lib/apiClient.js';
import {
  formatEventDateTime,
  formatPriceFromCents,
  formatTicketPrice,
  hasEventStarted,
  parsePriceToCents,
} from '../events/filterUtils.js';
import { useBookTicketsMutation } from './useBookings.js';

function createIdempotencyKey() {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return `bk-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function parseWholeTickets(value) {
  const trimmed = String(value ?? '').trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const count = Number(trimmed);
  if (!Number.isSafeInteger(count) || count < 1) return null;
  return count;
}

const ALLOCATION_PRESETS = [
  { id: 'solo', label: 'Solo Pass', count: 1, subtitle: 'Single floor/reserved seat lock' },
  { id: 'pair', label: 'Pair Pass', count: 2, subtitle: 'Adjacent two-seat allocation' },
  { id: 'group', label: 'Group Block', count: 4, subtitle: 'Four-seat party reservation' },
];

/**
 * Two-column FOYER box-office reservation counter with rolling monospace receipt
 * and Idempotency-Key duplicate submission protection.
 */
export default function BookModal({ event, isOpen, onClose, onBooked }) {
  const [ticketsInput, setTicketsInput] = useState('1');
  const [validationError, setValidationError] = useState('');
  const bookMutation = useBookTicketsMutation();
  const idempotencyKeysRef = useRef(new Map());
  const { reset: resetBookMutation } = bookMutation;

  useEffect(() => {
    if (!isOpen) return;
    setTicketsInput('1');
    setValidationError('');
    resetBookMutation();
  }, [event?.id, isOpen, resetBookMutation]);

  if (!event) return null;

  const parsedTickets = parseWholeTickets(ticketsInput);
  const currentNumeric = parsedTickets ?? 1;
  const maxSeats = Math.max(1, event.seatsAvailable);
  const unitCents = parsePriceToCents(event.ticketPrice) ?? 0;
  const totalPreview =
    parsedTickets !== null ? formatPriceFromCents(unitCents * parsedTickets) : '—';

  function handleClose() {
    if (bookMutation.isPending) return;
    onClose?.();
  }

  function updateQuantity(nextCount) {
    const clamped = Math.min(maxSeats, Math.max(1, nextCount));
    setTicketsInput(String(clamped));
    if (validationError) setValidationError('');
    if (bookMutation.isError) bookMutation.reset();
  }

  function getOrCreateAttemptKey(ticketCount) {
    const cacheKey = `${event.id}:${ticketCount}`;
    if (!idempotencyKeysRef.current.has(cacheKey)) {
      idempotencyKeysRef.current.set(cacheKey, createIdempotencyKey());
    }
    return {
      cacheKey,
      idempotencyKey: idempotencyKeysRef.current.get(cacheKey),
    };
  }

  function handleSubmit(submitEvent) {
    submitEvent.preventDefault();

    if (hasEventStarted(event.dateTime)) {
      setValidationError('This event has already started and cannot be booked.');
      return;
    }

    if (parsedTickets === null) {
      setValidationError('Please enter a whole number of at least 1 ticket.');
      return;
    }

    if (parsedTickets > event.seatsAvailable) {
      setValidationError(
        `Only ${event.seatsAvailable} ${event.seatsAvailable === 1 ? 'seat' : 'seats'} available.`,
      );
      return;
    }

    setValidationError('');
    const { cacheKey, idempotencyKey } = getOrCreateAttemptKey(parsedTickets);

    bookMutation.mutate(
      { eventId: event.id, tickets: parsedTickets, idempotencyKey },
      {
        onSuccess: (booking) => {
          idempotencyKeysRef.current.delete(cacheKey);
          onBooked?.(booking);
        },
      },
    );
  }

  const serverError = bookMutation.isError ? normalizeApiError(bookMutation.error) : null;
  const canDecrease = !bookMutation.isPending && parsedTickets !== null && currentNumeric > 1;
  const canIncrease =
    !bookMutation.isPending &&
    event.seatsAvailable > 0 &&
    (parsedTickets === null || currentNumeric < event.seatsAvailable);

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Book Tickets"
      maxWidthClass="max-w-3xl"
      tone="obsidian"
    >
      <form noValidate onSubmit={handleSubmit} className="space-y-5">
        {serverError && <Alert variant="error">{serverError.message}</Alert>}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Column: Tactile Pass Tiers & Quantity Steppers */}
          <div className="space-y-5 lg:col-span-7">
            <div className="rounded-xl border border-[rgba(243,239,230,0.12)] bg-[#0C0B0A] p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-display text-lg font-bold tracking-tight text-[#F3EFE6]">
                    {event.name}
                  </p>
                  <p className="mt-1.5 flex items-center gap-1.5 text-sm text-[#C6C0B4]">
                    <MapPinIcon className="h-3.5 w-3.5 shrink-0 text-[#F09D2B]" />
                    <span className="truncate">{event.venue}</span>
                  </p>
                  <p className="mt-1 flex items-center gap-1.5 font-mono-tabular text-xs text-[#A19A8E]">
                    <CalendarIcon className="h-3.5 w-3.5 shrink-0 text-[#A19A8E]" />
                    <span>{formatEventDateTime(event.dateTime)}</span>
                  </p>
                </div>
                <span className="font-mono-tabular inline-flex shrink-0 items-center gap-1 rounded-full border border-[rgba(243,239,230,0.16)] bg-[#1F1C18] px-2.5 py-1 text-xs font-medium text-[#F7B14A]">
                  <TicketIcon className="h-3.5 w-3.5 text-[#F09D2B]" />
                  <span>{event.seatsAvailable} left</span>
                </span>
              </div>
            </div>

            <div>
              <p className="font-mono-tabular text-[11px] font-medium uppercase tracking-[0.18em] text-[#A19A8E]">
                Quick Allocation Preset
              </p>
              <div
                role="radiogroup"
                aria-label="Ticket allocation presets"
                className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3"
              >
                {ALLOCATION_PRESETS.map((preset) => {
                  const selected = parsedTickets === preset.count;
                  const unavailable = event.seatsAvailable < preset.count || bookMutation.isPending;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      disabled={unavailable}
                      onClick={() => updateQuantity(preset.count)}
                      className={`flex flex-col items-start rounded-xl border p-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                        selected
                          ? 'border-[#F09D2B] bg-[#F09D2B]/12 text-[#F3EFE6]'
                          : 'border-[rgba(243,239,230,0.14)] bg-[#1F1C18] text-[#C6C0B4] hover:border-[rgba(243,239,230,0.34)]'
                      }`}
                    >
                      <span className="font-display text-sm font-bold text-[#F3EFE6]">
                        {preset.label}
                      </span>
                      <span className="font-mono-tabular mt-0.5 text-[11px] text-[#F09D2B]">
                        &times;{preset.count} {preset.count === 1 ? 'seat' : 'seats'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label
                htmlFor="book-tickets"
                className="font-mono-tabular block text-[11px] font-medium uppercase tracking-[0.18em] text-[#A19A8E]"
              >
                Number of Tickets
              </label>
              <div className="mt-2 flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Decrease tickets"
                  disabled={!canDecrease}
                  onClick={() => updateQuantity(currentNumeric - 1)}
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[rgba(243,239,230,0.2)] bg-[#1F1C18] text-[#F3EFE6] transition-colors hover:border-[#F09D2B] disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <MinusIcon className="h-4 w-4" />
                </button>
                <input
                  id="book-tickets"
                  type="number"
                  min={1}
                  max={maxSeats}
                  step={1}
                  value={ticketsInput}
                  disabled={bookMutation.isPending}
                  onChange={(e) => {
                    setTicketsInput(e.target.value);
                    if (validationError) setValidationError('');
                    if (bookMutation.isError) bookMutation.reset();
                  }}
                  className="font-mono-tabular block h-11 w-full rounded-lg border border-[rgba(243,239,230,0.2)] bg-[#0C0B0A] px-3 py-2 text-center text-base font-medium text-[#F3EFE6] focus:border-[#F09D2B] focus:outline-none focus:ring-2 focus:ring-[#F09D2B]/20"
                />
                <button
                  type="button"
                  aria-label="Increase tickets"
                  disabled={!canIncrease}
                  onClick={() => updateQuantity(parsedTickets === null ? 1 : currentNumeric + 1)}
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[rgba(243,239,230,0.2)] bg-[#1F1C18] text-[#F3EFE6] transition-colors hover:border-[#F09D2B] disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <PlusIcon className="h-4 w-4" />
                </button>
              </div>
              {validationError && (
                <p className="mt-2 text-xs font-medium text-[#EF5350]">{validationError}</p>
              )}
            </div>
          </div>

          {/* Right Column: Monospace Architectural Receipt with Rolling Odometer */}
          <aside className="flex flex-col justify-between rounded-2xl border border-[rgba(243,239,230,0.16)] bg-[#0C0B0A] p-5 lg:col-span-5">
            <div>
              <div className="flex items-center justify-between border-b border-[rgba(243,239,230,0.10)] pb-3">
                <span className="font-mono-tabular text-[11px] font-medium uppercase tracking-[0.18em] text-[#A19A8E]">
                  Box Office Receipt
                </span>
                <span className="font-mono-tabular text-[11px] text-[#4ADE80]">LIVE LOCK</span>
              </div>

              <dl className="mt-4 space-y-3 text-sm">
                <div className="flex items-baseline justify-between">
                  <dt className="text-[#A19A8E]">Price per ticket</dt>
                  <dd className="font-mono-tabular font-medium text-[#F3EFE6]">
                    {formatTicketPrice(event.ticketPrice)}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between">
                  <dt className="text-[#A19A8E]">Quantity selected</dt>
                  <dd className="font-mono-tabular font-medium text-[#F3EFE6]">
                    &times; {parsedTickets ?? 0}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between">
                  <dt className="text-[#A19A8E]">Service Fee</dt>
                  <dd className="font-mono-tabular font-medium text-[#4ADE80]">₹0.00</dd>
                </div>
              </dl>

              <div className="mt-5 border-t border-dashed border-[rgba(243,239,230,0.2)] pt-4">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-sm font-semibold text-[#F3EFE6]">Total Price</span>
                  <RollingNumber
                    value={totalPreview}
                    className="text-2xl font-medium text-[#F09D2B]"
                  />
                </div>
                <p className="mt-2 flex items-center gap-1.5 text-xs text-[#A19A8E]">
                  <ShieldCheckIcon className="h-3.5 w-3.5 shrink-0 text-[#4ADE80]" />
                  <span>Protected by transactional idempotency key</span>
                </p>
              </div>
            </div>

            <div className="mt-6 space-y-2.5 border-t border-[rgba(243,239,230,0.10)] pt-4">
              <MagneticButton
                type="submit"
                disabled={bookMutation.isPending}
                className="w-full"
              >
                {bookMutation.isPending ? 'Confirming...' : 'Confirm Booking'}
              </MagneticButton>
              <Button
                type="button"
                variant="secondary"
                onClick={handleClose}
                disabled={bookMutation.isPending}
                className="w-full"
              >
                Close
              </Button>
            </div>
          </aside>
        </div>
      </form>
    </Modal>
  );
}
