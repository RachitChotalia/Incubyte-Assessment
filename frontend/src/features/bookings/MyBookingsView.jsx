import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Link } from 'react-router-dom';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import { TicketIcon } from '../../components/ui/Icons.jsx';
import Modal from '../../components/ui/Modal.jsx';
import RollingNumber from '../../components/ui/RollingNumber.jsx';
import { RowListSkeleton } from '../../components/ui/Skeleton.jsx';
import Toast from '../../components/ui/Toast.jsx';
import { normalizeApiError } from '../../lib/apiClient.js';
import { EDITORIAL_EASE, SNAPPY_SPRING } from '../../lib/motion.js';
import { useAuth } from '../auth/useAuth.js';
import { formatTicketPrice, hasEventStarted } from '../events/filterUtils.js';
import BookingCard from './BookingCard.jsx';
import { useCancelBookingMutation, useMyBookingsQuery } from './useBookings.js';

const STATUS_TABS = [
  { key: 'ALL', label: 'All' },
  { key: 'UPCOMING', label: 'Upcoming' },
  { key: 'CONFIRMED', label: 'Confirmed' },
  { key: 'PAST', label: 'Past' },
  { key: 'CANCELLED', label: 'Cancelled' },
];

/**
 * Logged-in customer's FOYER theatre-pass wallet with rolling KPI metrics,
 * animated filter tabs, and obsidian cancellation modal.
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
  const confirmedBookings = bookings.filter((b) => b.status === 'CONFIRMED');
  const upcomingBookings = confirmedBookings.filter(
    (b) => !b.event?.dateTime || !hasEventStarted(b.event.dateTime),
  );
  const pastBookings = confirmedBookings.filter(
    (b) => Boolean(b.event?.dateTime) && hasEventStarted(b.event.dateTime),
  );
  const cancelledBookings = bookings.filter((b) => b.status === 'CANCELLED');

  const activeTicketsTotal = confirmedBookings.reduce((sum, b) => sum + (b.tickets || 0), 0);

  const countsByKey = {
    ALL: bookings.length,
    UPCOMING: upcomingBookings.length,
    CONFIRMED: confirmedBookings.length,
    PAST: pastBookings.length,
    CANCELLED: cancelledBookings.length,
  };

  const filteredBookings =
    statusFilter === 'ALL'
      ? bookings
      : statusFilter === 'UPCOMING'
        ? upcomingBookings
        : statusFilter === 'PAST'
          ? pastBookings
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
    return <RowListSkeleton label="Loading your bookings..." />;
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
      <div className="rounded-2xl border border-[rgba(243,239,230,0.14)] bg-[#161412] p-12 text-center shadow-xl shadow-black/40">
        <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-xl border border-[#F09D2B]/30 bg-[#F09D2B]/12 text-[#F09D2B]">
          <TicketIcon className="h-5 w-5" />
        </div>
        <h2 className="mt-4 font-display text-xl font-bold text-[#F3EFE6]">No bookings yet</h2>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-[#C6C0B4]">
          When you reserve seats across the FOYER programme, each confirmed pass stub will appear
          here.
        </p>
        <Link
          to="/"
          className="mt-6 inline-flex items-center rounded-lg bg-[#F09D2B] px-5 py-2.5 text-sm font-semibold text-[#0C0B0A] shadow-xs shadow-[#F09D2B]/20 transition-colors hover:bg-[#F7B14A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F09D2B] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0C0B0A]"
        >
          Browse Events
        </Link>
      </div>
    );
  }

  const cancelError = cancelMutation.isError ? normalizeApiError(cancelMutation.error) : null;

  return (
    <div className="space-y-6">
      <AnimatePresence>
        {cancelSuccessMessage && (
          <Toast
            variant="success"
            title="Reservation Cancelled"
            onDismiss={() => setCancelSuccessMessage('')}
          >
            {cancelSuccessMessage}
          </Toast>
        )}
      </AnimatePresence>

      {/* Monospace KPI Ledger */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-[rgba(243,239,230,0.12)] bg-[#161412] px-5 py-4">
          <p className="font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-[#A19A8E]">
            Total Reservations
          </p>
          <p className="mt-1.5 font-mono-tabular text-3xl font-bold text-[#F3EFE6]">
            <RollingNumber value={bookings.length} />
          </p>
        </div>

        <div className="rounded-2xl border border-[rgba(243,239,230,0.12)] bg-[#161412] px-5 py-4">
          <p className="font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-[#A19A8E]">
            Active Tickets
          </p>
          <p className="mt-1.5 font-mono-tabular text-3xl font-bold text-[#4ADE80]">
            <RollingNumber value={activeTicketsTotal} />
          </p>
        </div>

        <div className="rounded-2xl border border-[rgba(243,239,230,0.12)] bg-[#161412] px-5 py-4">
          <p className="font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-[#A19A8E]">
            Cancelled Orders
          </p>
          <p className="mt-1.5 font-mono-tabular text-3xl font-bold text-[#C6C0B4]">
            <RollingNumber value={cancelledBookings.length} />
          </p>
        </div>
      </div>

      {/* Filter Ribbon with layoutId Tungsten Underline */}
      <div className="flex flex-wrap items-center gap-1 border-b border-[rgba(243,239,230,0.12)] pb-1">
        {STATUS_TABS.map((tab) => {
          const active = statusFilter === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`relative px-4 py-2.5 font-mono text-xs font-medium tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F09D2B] ${
                active ? 'text-[#F3EFE6]' : 'text-[#A19A8E] hover:text-[#F3EFE6]'
              }`}
            >
              <span>
                {tab.label} ({countsByKey[tab.key]})
              </span>
              {active && (
                <motion.span
                  layoutId="foyer-wallet-tab-underline"
                  transition={SNAPPY_SPRING}
                  aria-hidden="true"
                  className="absolute inset-x-2 -bottom-1 h-0.5 rounded-full bg-[#F09D2B]"
                />
              )}
            </button>
          );
        })}
      </div>

      {filteredBookings.length === 0 ? (
        <div className="rounded-2xl border border-[rgba(243,239,230,0.12)] bg-[#161412] p-10 text-center text-sm text-[#C6C0B4]">
          No {statusFilter.toLowerCase()} bookings found.
        </div>
      ) : (
        <div className="space-y-5">
          {filteredBookings.map((booking, index) => (
            <motion.div
              key={booking.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.35,
                delay: Math.min(index * 0.04, 0.2),
                ease: EDITORIAL_EASE,
              }}
            >
              <BookingCard
                booking={booking}
                onRequestCancel={(selected) => {
                  setCancelSuccessMessage('');
                  setBookingToCancel(selected);
                }}
              />
            </motion.div>
          ))}
        </div>
      )}

      <Modal
        tone="obsidian"
        isOpen={Boolean(bookingToCancel)}
        onClose={() => {
          if (!cancelMutation.isPending) setBookingToCancel(null);
        }}
        title="Confirm Booking Cancellation"
      >
        {bookingToCancel && (
          <div className="space-y-5 text-sm text-[#C6C0B4]">
            {cancelError && <Alert variant="error">{cancelError.message}</Alert>}

            <p className="leading-relaxed">
              Are you sure you want to cancel your pass for{' '}
              <span className="font-semibold text-[#F3EFE6]">
                {bookingToCancel.event?.name || 'this event'}
              </span>
              ? Reserved seats will return immediately to live inventory.
            </p>

            <div className="space-y-2 rounded-xl border border-[rgba(243,239,230,0.14)] bg-[#0C0B0A] p-4 font-mono-tabular text-xs">
              <div className="flex justify-between">
                <span className="uppercase tracking-wider text-[#A19A8E]">Tickets</span>
                <span className="font-semibold text-[#F3EFE6]">{bookingToCancel.tickets}</span>
              </div>
              <div className="flex justify-between">
                <span className="uppercase tracking-wider text-[#A19A8E]">Total Value</span>
                <span className="font-semibold text-[#F09D2B]">
                  {formatTicketPrice(bookingToCancel.totalPrice)}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 border-t border-[rgba(243,239,230,0.10)] pt-4">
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
