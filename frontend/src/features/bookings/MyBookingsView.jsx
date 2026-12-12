import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import Modal from '../../components/ui/Modal.jsx';
import Spinner from '../../components/ui/Spinner.jsx';
import { normalizeApiError } from '../../lib/apiClient.js';
import { useAuth } from '../auth/useAuth.js';
import { formatTicketPrice } from '../events/filterUtils.js';
import BookingCard from './BookingCard.jsx';
import { useCancelBookingMutation, useMyBookingsQuery } from './useBookings.js';

const STATUS_TABS = [
  { key: 'ALL', label: 'All' },
  { key: 'CONFIRMED', label: 'Confirmed' },
  { key: 'CANCELLED', label: 'Cancelled' },
];

/**
 * Logged-in customer's booking history list with status tabs and cancellation confirmation.
 */
export default function MyBookingsView() {
  const { isAuthenticated } = useAuth();
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [bookingToCancel, setBookingToCancel] = useState(null);
  const [cancelSuccessMessage, setCancelSuccessMessage] = useState('');

  const bookingsQuery = useMyBookingsQuery({ enabled: isAuthenticated });
  const cancelMutation = useCancelBookingMutation();
  const { reset: resetCancelMutation } = cancelMutation;

  useEffect(() => {
    if (bookingToCancel) {
      resetCancelMutation();
    }
  }, [bookingToCancel, resetCancelMutation]);

  const bookings = bookingsQuery.data ?? [];
  const confirmedCount = bookings.filter((b) => b.status === 'CONFIRMED').length;
  const cancelledCount = bookings.filter((b) => b.status === 'CANCELLED').length;

  const countsByKey = {
    ALL: bookings.length,
    CONFIRMED: confirmedCount,
    CANCELLED: cancelledCount,
  };

  const filteredBookings =
    statusFilter === 'ALL'
      ? bookings
      : bookings.filter((booking) => booking.status === statusFilter);

  function handleConfirmCancel() {
    if (!bookingToCancel) return;

    cancelMutation.mutate(bookingToCancel.id, {
      onSuccess: () => {
        const eventName = bookingToCancel.event?.name || 'your event';
        setBookingToCancel(null);
        setCancelSuccessMessage(
          `Booking cancelled for ${eventName}. Tickets have been returned to availability.`,
        );
      },
    });
  }

  if (bookingsQuery.isLoading) {
    return (
      <div className="flex min-h-[24vh] items-center justify-center rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <Spinner label="Loading your bookings..." />
      </div>
    );
  }

  if (bookingsQuery.isError) {
    return (
      <Alert variant="error" title="Could not load bookings">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <span>{normalizeApiError(bookingsQuery.error).message}</span>
          <Button variant="secondary" size="sm" onClick={() => bookingsQuery.refetch()}>
            Try Again
          </Button>
        </div>
      </Alert>
    );
  }

  if (bookings.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">No bookings yet</h2>
        <p className="mt-1 text-sm text-slate-600">
          When you reserve tickets for upcoming events, they will appear here.
        </p>
        <Link
          to="/"
          className="mt-5 inline-flex items-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
        >
          Browse Events
        </Link>
      </div>
    );
  }

  const cancelError = cancelMutation.isError ? normalizeApiError(cancelMutation.error) : null;

  return (
    <div className="space-y-5">
      {cancelSuccessMessage && <Alert variant="success">{cancelSuccessMessage}</Alert>}

      <div className="flex flex-wrap items-center gap-2">
        {STATUS_TABS.map((tab) => {
          const active = statusFilter === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                active
                  ? 'bg-indigo-600 text-white'
                  : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {tab.label} ({countsByKey[tab.key]})
            </button>
          );
        })}
      </div>

      {filteredBookings.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-600 shadow-sm">
          No {statusFilter.toLowerCase()} bookings found.
        </div>
      ) : (
        <div className="space-y-4">
          {filteredBookings.map((booking) => (
            <BookingCard
              key={booking.id}
              booking={booking}
              onRequestCancel={(selected) => {
                setCancelSuccessMessage('');
                setBookingToCancel(selected);
              }}
            />
          ))}
        </div>
      )}

      <Modal
        isOpen={Boolean(bookingToCancel)}
        onClose={() => {
          if (!cancelMutation.isPending) setBookingToCancel(null);
        }}
        title="Confirm Booking Cancellation"
      >
        {bookingToCancel && (
          <div className="space-y-4 text-sm text-slate-700">
            {cancelError && <Alert variant="error">{cancelError.message}</Alert>}

            <p>
              Are you sure you want to cancel your booking for{' '}
              <span className="font-semibold text-slate-900">
                {bookingToCancel.event?.name || 'this event'}
              </span>
              ?
            </p>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p>
                Tickets: <span className="font-semibold">{bookingToCancel.tickets}</span>
              </p>
              <p>
                Total Value:{' '}
                <span className="font-semibold">
                  {formatTicketPrice(bookingToCancel.totalPrice)}
                </span>
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setBookingToCancel(null)}
                disabled={cancelMutation.isPending}
              >
                Keep Booking
              </Button>
              <Button
                type="button"
                variant="danger"
                onClick={handleConfirmCancel}
                disabled={cancelMutation.isPending}
              >
                {cancelMutation.isPending ? 'Cancelling...' : 'Confirm Cancellation'}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
