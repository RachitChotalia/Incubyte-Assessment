import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Alert from '../components/ui/Alert.jsx';
import Button from '../components/ui/Button.jsx';
import Spinner from '../components/ui/Spinner.jsx';
import { useAuth } from '../features/auth/useAuth.js';
import BookModal from '../features/bookings/BookModal.jsx';
import EventCard from '../features/events/EventCard.jsx';
import EventFilters from '../features/events/EventFilters.jsx';
import {
  areEventFiltersActive,
  formatTicketPrice,
  parseEventFiltersFromSearchParams,
  serializeEventFiltersToParams,
} from '../features/events/filterUtils.js';
import { useEventsQuery } from '../features/events/useEvents.js';
import { normalizeApiError } from '../lib/apiClient.js';

export default function EventsPage() {
  const { isLoading: isAuthLoading, isAuthenticated } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [confirmedBooking, setConfirmedBooking] = useState(null);

  const filters = parseEventFiltersFromSearchParams(searchParams);
  const hasActiveFilters = areEventFiltersActive(filters);

  const eventsQuery = useEventsQuery(filters, { enabled: isAuthenticated });
  const events = eventsQuery.data ?? [];

  function handleApplyFilters(nextFilters) {
    setSearchParams(serializeEventFiltersToParams(nextFilters));
  }

  function handleClearFilters() {
    setSearchParams({});
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            Event Ticket Booking
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Discover upcoming concerts, conferences, sports, and theatre events.
          </p>
        </div>
        {isAuthenticated && !eventsQuery.isLoading && !eventsQuery.isError && (
          <p className="text-sm font-medium text-slate-600">
            {events.length} {events.length === 1 ? 'event' : 'events'} available
          </p>
        )}
      </div>

      {isAuthLoading ? (
        <div className="flex min-h-[24vh] items-center justify-center rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <Spinner label="Checking session..." />
        </div>
      ) : !isAuthenticated ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">Welcome to EventBook</h2>
          <p className="mt-2 text-sm text-slate-600">
            Sign in to browse upcoming events, search schedules and prices, and book tickets.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              to="/login"
              className="inline-flex items-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
            >
              Sign In
            </Link>
            <Link
              to="/register"
              className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Create Account
            </Link>
          </div>
        </div>
      ) : (
        <>
          {confirmedBooking && (
            <Alert variant="success" title="Booking Confirmed">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <span>
                  Reserved {confirmedBooking.tickets}{' '}
                  {confirmedBooking.tickets === 1 ? 'ticket' : 'tickets'} for{' '}
                  {confirmedBooking.event?.name || 'your event'} (
                  {formatTicketPrice(confirmedBooking.totalPrice)}).
                </span>
                <div className="flex items-center gap-3">
                  <Link
                    to="/my-bookings"
                    className="font-semibold text-emerald-900 underline hover:text-emerald-700"
                  >
                    View My Bookings
                  </Link>
                  <button
                    type="button"
                    onClick={() => setConfirmedBooking(null)}
                    className="text-xs font-medium text-emerald-800 hover:underline"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            </Alert>
          )}

          <EventFilters
            filters={filters}
            hasActiveFilters={hasActiveFilters}
            onApplyFilters={handleApplyFilters}
            onClearFilters={handleClearFilters}
          />

          {eventsQuery.isLoading ? (
            <div className="flex min-h-[24vh] items-center justify-center rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
              <Spinner label="Loading upcoming events..." />
            </div>
          ) : eventsQuery.isError ? (
            <Alert variant="error" title="Could not load events">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <span>{normalizeApiError(eventsQuery.error).message}</span>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => eventsQuery.refetch()}
                >
                  Try Again
                </Button>
              </div>
            </Alert>
          ) : events.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
              <h2 className="text-lg font-semibold text-slate-900">No upcoming events found</h2>
              <p className="mt-1 text-sm text-slate-600">
                {hasActiveFilters
                  ? 'Try adjusting or clearing your search filters to see more events.'
                  : 'Check back soon for newly announced events.'}
              </p>
              {hasActiveFilters && (
                <div className="mt-4">
                  <Button variant="secondary" size="sm" onClick={handleClearFilters}>
                    Clear Filters
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {events.map((event) => (
                <EventCard
                  key={event.id}
                  event={event}
                  onBook={(targetEvent) => {
                    setConfirmedBooking(null);
                    setSelectedEvent(targetEvent);
                  }}
                />
              ))}
            </div>
          )}

          <BookModal
            event={selectedEvent}
            isOpen={Boolean(selectedEvent)}
            onClose={() => setSelectedEvent(null)}
            onBooked={(booking) => {
              setSelectedEvent(null);
              setConfirmedBooking(booking);
            }}
          />
        </>
      )}
    </section>
  );
}
