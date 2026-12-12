import { useEffect, useRef, useState } from 'react';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import Modal from '../../components/ui/Modal.jsx';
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

/**
 * Interactive ticket reservation modal displaying exact cent-based totals and Idempotency-Key safety.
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
  const unitCents = parsePriceToCents(event.ticketPrice) ?? 0;
  const totalPreview =
    parsedTickets !== null ? formatPriceFromCents(unitCents * parsedTickets) : '—';

  function handleClose() {
    if (bookMutation.isPending) return;
    onClose?.();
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

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Book Tickets">
      <form noValidate onSubmit={handleSubmit} className="space-y-4">
        {serverError && <Alert variant="error">{serverError.message}</Alert>}

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
          <p className="font-semibold text-slate-900">{event.name}</p>
          <p className="mt-1 text-slate-600">{event.venue}</p>
          <p className="text-slate-600">{formatEventDateTime(event.dateTime)}</p>
          <div className="mt-3 flex items-center justify-between border-t border-slate-200 pt-2">
            <span className="text-slate-600">Price per ticket</span>
            <span className="font-semibold text-slate-900">
              {formatTicketPrice(event.ticketPrice)}
            </span>
          </div>
          <div className="mt-1 flex items-center justify-between">
            <span className="text-slate-600">Seats remaining</span>
            <span className="font-semibold text-slate-900">{event.seatsAvailable}</span>
          </div>
        </div>

        <div>
          <label htmlFor="book-tickets" className="block text-sm font-medium text-slate-700">
            Number of Tickets
          </label>
          <input
            id="book-tickets"
            type="number"
            min={1}
            max={Math.max(1, event.seatsAvailable)}
            step={1}
            value={ticketsInput}
            disabled={bookMutation.isPending}
            onChange={(e) => {
              setTicketsInput(e.target.value);
              if (validationError) setValidationError('');
              if (bookMutation.isError) bookMutation.reset();
            }}
            className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
          />
          {validationError && (
            <p className="mt-1 text-xs font-medium text-rose-600">{validationError}</p>
          )}
        </div>

        <div className="flex items-center justify-between rounded-xl border border-indigo-100 bg-indigo-50 px-4 py-3">
          <span className="text-sm font-medium text-indigo-900">Total Price</span>
          <span className="text-lg font-bold text-indigo-900">{totalPreview}</span>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="secondary"
            onClick={handleClose}
            disabled={bookMutation.isPending}
          >
            Close
          </Button>
          <Button type="submit" disabled={bookMutation.isPending}>
            {bookMutation.isPending ? 'Confirming...' : 'Confirm Booking'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
