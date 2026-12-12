import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Alert from '../components/ui/Alert.jsx';
import Button from '../components/ui/Button.jsx';
import { ChevronLeftIcon } from '../components/ui/Icons.jsx';
import { EventGridSkeleton } from '../components/ui/Skeleton.jsx';
import Toast from '../components/ui/Toast.jsx';
import BookModal from '../features/bookings/BookModal.jsx';
import EventDossierContent from '../features/events/EventDossierContent.jsx';
import { formatTicketPrice } from '../features/events/filterUtils.js';
import { useEventDetailQuery } from '../features/events/useEvents.js';
import { normalizeApiError } from '../lib/apiClient.js';

export default function EventDetailsPage() {
  const { id } = useParams();
  const detailQuery = useEventDetailQuery(id);
  const [bookOpen, setBookOpen] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState(null);

  const event = detailQuery.data;

  return (
    <div className="foyer-ambient-stage min-h-[calc(100vh-4.25rem)] bg-[#0C0B0A] text-[#F3EFE6]">
      <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[rgba(243,239,230,0.10)] pb-4">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#C6C0B4] transition-colors hover:text-[#F09D2B]"
          >
            <ChevronLeftIcon className="h-4 w-4" />
            <span>Back to Programme</span>
          </Link>
          {event?.eventCode && (
            <span className="font-mono-tabular text-xs text-[#A19A8E]">
              Stage Reference &middot; {event.eventCode}
            </span>
          )}
        </div>

        {confirmedBooking && (
          <Toast
            variant="success"
            title="Booking Confirmed"
            onDismiss={() => setConfirmedBooking(null)}
          >
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <span>
                Reserved {confirmedBooking.tickets}{' '}
                {confirmedBooking.tickets === 1 ? 'ticket' : 'tickets'} (
                {formatTicketPrice(confirmedBooking.totalPrice)}).
              </span>
              <Link
                to="/my-bookings"
                className="font-semibold text-[#4ADE80] underline hover:text-[#F3EFE6]"
              >
                View My Bookings
              </Link>
            </div>
          </Toast>
        )}

        {detailQuery.isLoading ? (
          <EventGridSkeleton count={2} label="Loading event details..." />
        ) : detailQuery.isError ? (
          <Alert variant="error" title="Could not load event">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <span>{normalizeApiError(detailQuery.error).message}</span>
              <Button variant="secondary" size="sm" onClick={() => detailQuery.refetch()}>
                Try Again
              </Button>
            </div>
          </Alert>
        ) : event ? (
          <>
            <EventDossierContent
              event={event}
              showPageTitle
              onBook={() => {
                setConfirmedBooking(null);
                setBookOpen(true);
              }}
            />
            <BookModal
              event={event}
              isOpen={bookOpen}
              onClose={() => setBookOpen(false)}
              onBooked={(booking) => {
                setBookOpen(false);
                setConfirmedBooking(booking);
              }}
            />
          </>
        ) : null}
      </div>
    </div>
  );
}
