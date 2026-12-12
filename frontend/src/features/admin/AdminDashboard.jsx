import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import Alert from '../../components/ui/Alert.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';
import {
  CalendarIcon,
  MapPinIcon,
  PlusIcon,
  SearchIcon,
  UsersIcon,
  XIcon,
} from '../../components/ui/Icons.jsx';
import Modal from '../../components/ui/Modal.jsx';
import RollingNumber from '../../components/ui/RollingNumber.jsx';
import { RowListSkeleton } from '../../components/ui/Skeleton.jsx';
import Toast from '../../components/ui/Toast.jsx';
import { normalizeApiError } from '../../lib/apiClient.js';
import { SNAPPY_SPRING } from '../../lib/motion.js';
import { useAuth } from '../auth/useAuth.js';
import FoyerPoster from '../events/FoyerPoster.jsx';
import { getCategoryTheme } from '../events/categoryTheme.js';
import {
  formatCategoryLabel,
  formatEventDateTime,
  formatTicketPrice,
  hasEventStarted,
} from '../events/filterUtils.js';
import AddSeatsModal from './AddSeatsModal.jsx';
import EventFormModal from './EventFormModal.jsx';
import {
  useAdminEventsQuery,
  useAdminUsersQuery,
  useApproveAdminMutation,
  useApproveEventMutation,
  useDeleteEventMutation,
  usePendingEventsQuery,
  useRejectAdminMutation,
  useRejectEventMutation,
} from './useAdmin.js';

const ADMIN_STATUS_VARIANT = {
  APPROVED: 'success',
  PENDING: 'warning',
  REJECTED: 'danger',
};

function getCapacityFillMetrics(seatsAvailable) {
  const count = Math.max(0, Number(seatsAvailable) || 0);
  const scaleBaseline = Math.max(count, 150);
  const percent = count === 0 ? 0 : Math.max(6, Math.min(100, Math.round((count / scaleBaseline) * 100)));
  const barClass =
    count === 0 ? 'bg-[#EF5350]' : count < 15 ? 'bg-[#F09D2B]' : 'bg-[#4ADE80]';
  return { count, percent, barClass };
}

export default function AdminDashboard() {
  const { isAdmin, isMasterAdmin } = useAuth();
  const [activeTab, setActiveTab] = useState('events');
  const [eventSearchQuery, setEventSearchQuery] = useState('');
  const [stockFilter, setStockFilter] = useState('all');
  const [feedback, setFeedback] = useState(null);
  const [formModalState, setFormModalState] = useState({ open: false, event: null });
  const [seatsTarget, setSeatsTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const eventsQuery = useAdminEventsQuery({ enabled: isAdmin });
  const pendingEventsQuery = usePendingEventsQuery({ enabled: isAdmin });
  const adminUsersQuery = useAdminUsersQuery({ enabled: isMasterAdmin });

  const deleteMutation = useDeleteEventMutation();
  const approveEventMutation = useApproveEventMutation();
  const rejectEventMutation = useRejectEventMutation();
  const approveAdminMutation = useApproveAdminMutation();
  const rejectAdminMutation = useRejectAdminMutation();

  const publishedEvents = eventsQuery.data ?? [];
  const pendingEvents = pendingEventsQuery.data ?? [];
  const adminUsers = adminUsersQuery.data ?? [];
  const pendingAdminCount = adminUsers.filter((a) => a.adminStatus === 'PENDING').length;
  const totalOpenSeats = publishedEvents.reduce(
    (sum, evt) => sum + (Number(evt.seatsAvailable) || 0),
    0,
  );
  const lowStockCount = publishedEvents.filter(
    (evt) => Number(evt.seatsAvailable) > 0 && Number(evt.seatsAvailable) < 15,
  ).length;
  const soldOutCount = publishedEvents.filter((evt) => Number(evt.seatsAvailable) <= 0).length;

  const trimmedSearch = eventSearchQuery.trim().toLowerCase();
  const filteredPublishedEvents = publishedEvents.filter((evt) => {
    const matchesSearch =
      !trimmedSearch ||
      String(evt.name || '').toLowerCase().includes(trimmedSearch) ||
      String(evt.venue || '').toLowerCase().includes(trimmedSearch) ||
      String(evt.eventCode || '').toLowerCase().includes(trimmedSearch) ||
      String(evt.category || '').toLowerCase().includes(trimmedSearch);

    const seats = Number(evt.seatsAvailable) || 0;
    const matchesStock =
      stockFilter === 'all' ||
      (stockFilter === 'low' && seats > 0 && seats < 15) ||
      (stockFilter === 'sold-out' && seats <= 0);

    return matchesSearch && matchesStock;
  });

  function showSuccess(message) {
    setFeedback({ variant: 'success', message });
  }

  function showError(err) {
    setFeedback({ variant: 'error', message: normalizeApiError(err).message });
  }

  function handleConfirmDelete() {
    if (!deleteTarget) return;
    deleteMutation.mutate(deleteTarget.id, {
      onSuccess: () => {
        showSuccess(`Event "${deleteTarget.name}" removed from active listings.`);
        setDeleteTarget(null);
      },
      onError: showError,
    });
  }

  return (
    <div className="space-y-6">
      {/* Authority & Primary Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[rgba(243,239,230,0.14)] bg-[#161412] p-5">
        <div className="flex flex-wrap items-center gap-3">
          <Badge variant={isMasterAdmin ? 'warning' : 'info'} className="font-mono uppercase">
            {isMasterAdmin ? 'Master Admin' : 'Admin'}
          </Badge>
          <span className="text-sm text-[#C6C0B4]">
            {isMasterAdmin
              ? 'Full platform inventory control & administrator approval authority'
              : 'Event inventory operations & organiser submission moderation'}
          </span>
        </div>

        <Button
          onClick={() => {
            setFeedback(null);
            setFormModalState({ open: true, event: null });
          }}
        >
          <PlusIcon className="h-4 w-4" />
          <span>Create Event</span>
        </Button>
      </div>

      {/* Monospace KPI Telemetry Strip */}
      <div className={`grid grid-cols-1 gap-3 ${isMasterAdmin ? 'sm:grid-cols-4' : 'sm:grid-cols-3'}`}>
        <div className="rounded-2xl border border-[rgba(243,239,230,0.12)] bg-[#161412] px-5 py-4">
          <p className="font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-[#A19A8E]">
            Published Events
          </p>
          <p className="mt-1.5 font-mono-tabular text-3xl font-bold text-[#F3EFE6]">
            <RollingNumber value={publishedEvents.length} />
          </p>
        </div>

        <div className="rounded-2xl border border-[rgba(243,239,230,0.12)] bg-[#161412] px-5 py-4">
          <p className="font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-[#A19A8E]">
            Open Seat Inventory
          </p>
          <p className="mt-1.5 font-mono-tabular text-3xl font-bold text-[#4ADE80]">
            <RollingNumber value={totalOpenSeats} />
          </p>
        </div>

        <div className="rounded-2xl border border-[rgba(243,239,230,0.12)] bg-[#161412] px-5 py-4">
          <p className="font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-[#A19A8E]">
            Pending Submissions
          </p>
          <p className="mt-1.5 font-mono-tabular text-3xl font-bold text-[#F09D2B]">
            <RollingNumber value={pendingEvents.length} />
          </p>
        </div>

        {isMasterAdmin && (
          <div className="rounded-2xl border border-[rgba(243,239,230,0.12)] bg-[#161412] px-5 py-4">
            <p className="font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-[#A19A8E]">
              Pending Admins
            </p>
            <p className="mt-1.5 font-mono-tabular text-3xl font-bold text-[#F7B14A]">
              <RollingNumber value={pendingAdminCount} />
            </p>
          </div>
        )}
      </div>

      <AnimatePresence>
        {feedback && (
          <Toast
            variant={feedback.variant}
            title={feedback.variant === 'error' ? 'Action Failed' : 'Console Updated'}
            onDismiss={() => setFeedback(null)}
          >
            {feedback.message}
          </Toast>
        )}
      </AnimatePresence>

      {/* Hairline Console Tab Switcher */}
      <div className="flex flex-wrap items-center gap-1 border-b border-[rgba(243,239,230,0.12)] pb-1">
        <button
          type="button"
          onClick={() => setActiveTab('events')}
          className={`relative px-4 py-2.5 font-mono text-xs font-medium tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F09D2B] ${
            activeTab === 'events' ? 'text-[#F3EFE6]' : 'text-[#A19A8E] hover:text-[#F3EFE6]'
          }`}
        >
          <span>Manage Events ({publishedEvents.length})</span>
          {activeTab === 'events' && (
            <motion.span
              layoutId="foyer-admin-tab-underline"
              transition={SNAPPY_SPRING}
              aria-hidden="true"
              className="absolute inset-x-2 -bottom-1 h-0.5 rounded-full bg-[#F09D2B]"
            />
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('approvals')}
          className={`relative px-4 py-2.5 font-mono text-xs font-medium tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F09D2B] ${
            activeTab === 'approvals' ? 'text-[#F3EFE6]' : 'text-[#A19A8E] hover:text-[#F3EFE6]'
          }`}
        >
          <span>Event Approvals ({pendingEvents.length})</span>
          {activeTab === 'approvals' && (
            <motion.span
              layoutId="foyer-admin-tab-underline"
              transition={SNAPPY_SPRING}
              aria-hidden="true"
              className="absolute inset-x-2 -bottom-1 h-0.5 rounded-full bg-[#F09D2B]"
            />
          )}
        </button>

        {isMasterAdmin && (
          <button
            type="button"
            onClick={() => setActiveTab('admins')}
            className={`relative px-4 py-2.5 font-mono text-xs font-medium tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F09D2B] ${
              activeTab === 'admins' ? 'text-[#F3EFE6]' : 'text-[#A19A8E] hover:text-[#F3EFE6]'
            }`}
          >
            <span>Admin Approvals ({pendingAdminCount})</span>
            {activeTab === 'admins' && (
              <motion.span
                layoutId="foyer-admin-tab-underline"
                transition={SNAPPY_SPRING}
                aria-hidden="true"
                className="absolute inset-x-2 -bottom-1 h-0.5 rounded-full bg-[#F09D2B]"
              />
            )}
          </button>
        )}
      </div>

      {activeTab === 'events' && (
        <div className="space-y-4">
          {eventsQuery.isLoading ? (
            <RowListSkeleton label="Loading managed events..." />
          ) : eventsQuery.isError ? (
            <Alert variant="error">{normalizeApiError(eventsQuery.error).message}</Alert>
          ) : publishedEvents.length === 0 ? (
            <div className="rounded-2xl border border-[rgba(243,239,230,0.14)] bg-[#161412] p-12 text-center text-sm text-[#C6C0B4]">
              No active published events yet. Click Create Event to publish one.
            </div>
          ) : (
            <>
              {/* Quick Search & Inventory Stock Filter Strip */}
              <div className="flex flex-col gap-3 rounded-2xl border border-[rgba(243,239,230,0.12)] bg-[#161412] p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative flex-1 sm:max-w-sm">
                  <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A19A8E]" />
                  <input
                    type="search"
                    aria-label="Filter managed events"
                    value={eventSearchQuery}
                    onChange={(e) => setEventSearchQuery(e.target.value)}
                    placeholder="Filter by code, show, or venue..."
                    className="h-9 w-full rounded-lg border border-[rgba(243,239,230,0.16)] bg-[#0C0B0A] pl-9 pr-8 text-xs text-[#F3EFE6] placeholder:text-[#A19A8E]/70 focus:border-[#F09D2B] focus:outline-none focus:ring-2 focus:ring-[#F09D2B]/20"
                  />
                  {eventSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setEventSearchQuery('')}
                      aria-label="Clear table filter"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#A19A8E] hover:text-[#F3EFE6]"
                    >
                      <XIcon className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setStockFilter('all')}
                    className={`rounded-full px-3 py-1 font-mono text-[11px] font-medium transition-colors ${
                      stockFilter === 'all'
                        ? 'bg-[#F09D2B] text-[#0C0B0A]'
                        : 'border border-[rgba(243,239,230,0.14)] bg-[#0C0B0A] text-[#C6C0B4] hover:border-[rgba(243,239,230,0.3)]'
                    }`}
                  >
                    All ({publishedEvents.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setStockFilter('low')}
                    className={`rounded-full px-3 py-1 font-mono text-[11px] font-medium transition-colors ${
                      stockFilter === 'low'
                        ? 'bg-[#F09D2B] text-[#0C0B0A]'
                        : 'border border-[rgba(243,239,230,0.14)] bg-[#0C0B0A] text-[#C6C0B4] hover:border-[rgba(243,239,230,0.3)]'
                    }`}
                  >
                    Low Stock ({lowStockCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setStockFilter('sold-out')}
                    className={`rounded-full px-3 py-1 font-mono text-[11px] font-medium transition-colors ${
                      stockFilter === 'sold-out'
                        ? 'bg-[#EF5350] text-[#0C0B0A]'
                        : 'border border-[rgba(243,239,230,0.14)] bg-[#0C0B0A] text-[#C6C0B4] hover:border-[rgba(243,239,230,0.3)]'
                    }`}
                  >
                    Sold Out ({soldOutCount})
                  </button>
                </div>
              </div>

              {filteredPublishedEvents.length === 0 ? (
                <div className="rounded-2xl border border-[rgba(243,239,230,0.12)] bg-[#161412] p-10 text-center text-sm text-[#C6C0B4]">
                  No published events match the active filter.{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setEventSearchQuery('');
                      setStockFilter('all');
                    }}
                    className="ml-1 font-semibold text-[#F09D2B] underline hover:text-[#F7B14A]"
                  >
                    Reset filters
                  </button>
                </div>
              ) : (
                <div className="overflow-hidden rounded-2xl border border-[rgba(243,239,230,0.14)] bg-[#161412]">
                  {/* Swiss Multi-Column Table Header */}
                  <div
                    aria-hidden="true"
                    className="hidden border-b border-[rgba(243,239,230,0.12)] bg-[#0C0B0A]/80 px-5 py-3 font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-[#A19A8E] lg:grid lg:grid-cols-12 lg:items-center lg:gap-4"
                  >
                    <div className="lg:col-span-4">Show &amp; Code</div>
                    <div className="lg:col-span-3">Venue &amp; Schedule</div>
                    <div className="lg:col-span-2">Capacity Telemetry</div>
                    <div className="lg:col-span-1">Tariff</div>
                    <div className="text-right lg:col-span-2">Operations</div>
                  </div>

                  <div className="divide-y divide-[rgba(243,239,230,0.10)]">
                    {filteredPublishedEvents.map((event) => {
                      const started = hasEventStarted(event.dateTime);
                      const soldOut = event.seatsAvailable <= 0;
                      const theme = getCategoryTheme(event.category);
                      const CategoryIcon = theme.Icon;
                      const capacity = getCapacityFillMetrics(event.seatsAvailable);

                      return (
                        <article
                          key={event.id}
                          aria-labelledby={`admin-evt-${event.id}`}
                          className="grid grid-cols-1 gap-4 px-5 py-4 transition-colors hover:bg-[#1F1C18]/65 lg:grid-cols-12 lg:items-center"
                        >
                          <div className="flex items-start gap-3.5 lg:col-span-4">
                            <div className="hidden h-14 w-11 shrink-0 overflow-hidden rounded-lg border border-[rgba(243,239,230,0.16)] sm:block">
                              <FoyerPoster event={event} variant="thumb" className="h-full w-full" />
                            </div>
                            <div className="min-w-0 space-y-1.5">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${theme.pillClass}`}
                                >
                                  <CategoryIcon className={`h-3 w-3 ${theme.iconClass}`} />
                                  <span>{formatCategoryLabel(event.category)}</span>
                                </span>
                                <span className="font-mono-tabular text-[11px] text-[#A19A8E]">
                                  {event.eventCode}
                                </span>
                                {started && <Badge variant="warning">Started</Badge>}
                                {!started && soldOut && <Badge variant="danger">Sold Out</Badge>}
                              </div>
                              <h2
                                id={`admin-evt-${event.id}`}
                                className="font-display text-base font-bold tracking-tight text-[#F3EFE6]"
                              >
                                {event.name}
                              </h2>
                            </div>
                          </div>

                          <div className="space-y-1 text-xs text-[#C6C0B4] lg:col-span-3">
                            <p className="flex items-center gap-1.5">
                              <MapPinIcon className="h-3.5 w-3.5 shrink-0 text-[#F09D2B]" />
                              <span className="truncate">{event.venue}</span>
                            </p>
                            <p className="flex items-center gap-1.5 font-mono-tabular text-[11px] text-[#A19A8E]">
                              <CalendarIcon className="h-3.5 w-3.5 shrink-0 text-[#A19A8E]" />
                              <span>{formatEventDateTime(event.dateTime)}</span>
                            </p>
                          </div>

                          <div className="space-y-1.5 lg:col-span-2">
                            <div className="flex items-center justify-between font-mono-tabular text-xs">
                              <span className="text-[#F3EFE6]">
                                {event.seatsAvailable} seats available
                              </span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#0C0B0A]">
                              <div
                                className={`h-full rounded-full transition-all duration-300 ${capacity.barClass}`}
                                style={{ width: `${capacity.percent}%` }}
                              />
                            </div>
                          </div>

                          <div className="font-mono-tabular text-sm font-bold text-[#F3EFE6] lg:col-span-1">
                            {formatTicketPrice(event.ticketPrice)}
                          </div>

                          <div className="flex flex-wrap items-center gap-2 lg:col-span-2 lg:justify-end">
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => {
                                setFeedback(null);
                                setSeatsTarget(event);
                              }}
                            >
                              Add Seats
                            </Button>
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => {
                                setFeedback(null);
                                setFormModalState({ open: true, event });
                              }}
                            >
                              Edit
                            </Button>
                            <Button
                              variant="danger"
                              size="sm"
                              onClick={() => {
                                setFeedback(null);
                                setDeleteTarget(event);
                              }}
                            >
                              Delete
                            </Button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {activeTab === 'approvals' && (
        <div className="space-y-4">
          {pendingEventsQuery.isLoading ? (
            <RowListSkeleton label="Loading pending event approvals..." />
          ) : pendingEventsQuery.isError ? (
            <Alert variant="error">{normalizeApiError(pendingEventsQuery.error).message}</Alert>
          ) : pendingEvents.length === 0 ? (
            <div className="rounded-2xl border border-[rgba(243,239,230,0.14)] bg-[#161412] p-12 text-center text-sm text-[#C6C0B4]">
              No organiser events pending approval.
            </div>
          ) : (
            pendingEvents.map((event) => {
              const theme = getCategoryTheme(event.category);
              const CategoryIcon = theme.Icon;
              return (
                <article
                  key={event.id}
                  aria-labelledby={`pending-evt-${event.id}`}
                  className="flex flex-col justify-between gap-4 rounded-2xl border border-[rgba(243,239,230,0.14)] bg-[#161412] p-5 transition-colors hover:border-[#F09D2B]/35 sm:flex-row sm:items-center"
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="warning">PENDING APPROVAL</Badge>
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${theme.pillClass}`}
                      >
                        <CategoryIcon className={`h-3.5 w-3.5 ${theme.iconClass}`} />
                        <span>{formatCategoryLabel(event.category)}</span>
                      </span>
                      <span className="font-mono-tabular text-xs text-[#A19A8E]">
                        {event.eventCode}
                      </span>
                    </div>
                    <h2
                      id={`pending-evt-${event.id}`}
                      className="font-display text-lg font-bold tracking-tight text-[#F3EFE6]"
                    >
                      {event.name}
                    </h2>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[#C6C0B4]">
                      <span className="inline-flex items-center gap-1.5">
                        <MapPinIcon className="h-3.5 w-3.5 text-[#F09D2B]" />
                        {event.venue}
                      </span>
                      <span className="inline-flex items-center gap-1.5 font-mono-tabular text-xs text-[#A19A8E]">
                        <CalendarIcon className="h-3.5 w-3.5" />
                        {formatEventDateTime(event.dateTime)}
                      </span>
                    </div>
                    <p className="font-mono-tabular text-xs text-[#C6C0B4]">
                      <span className="font-semibold text-[#F3EFE6]">
                        {formatTicketPrice(event.ticketPrice)}
                      </span>{' '}
                      &middot; {event.seatsAvailable} seats
                      {event.organiser && (
                        <span>
                          {' '}
                          &middot; Organiser: {event.organiser.name} ({event.organiser.email})
                        </span>
                      )}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      disabled={approveEventMutation.isPending || rejectEventMutation.isPending}
                      onClick={() =>
                        approveEventMutation.mutate(event.id, {
                          onSuccess: () => showSuccess(`Approved "${event.name}" for public booking.`),
                          onError: showError,
                        })
                      }
                    >
                      Approve
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      disabled={approveEventMutation.isPending || rejectEventMutation.isPending}
                      onClick={() =>
                        rejectEventMutation.mutate(event.id, {
                          onSuccess: () => showSuccess(`Rejected event "${event.name}".`),
                          onError: showError,
                        })
                      }
                    >
                      Reject
                    </Button>
                  </div>
                </article>
              );
            })
          )}
        </div>
      )}

      {activeTab === 'admins' && isMasterAdmin && (
        <div className="space-y-4">
          {adminUsersQuery.isLoading ? (
            <RowListSkeleton label="Loading admin accounts..." />
          ) : adminUsersQuery.isError ? (
            <Alert variant="error">{normalizeApiError(adminUsersQuery.error).message}</Alert>
          ) : adminUsers.length === 0 ? (
            <div className="rounded-2xl border border-[rgba(243,239,230,0.14)] bg-[#161412] p-12 text-center text-sm text-[#C6C0B4]">
              No administrator access requests yet.
            </div>
          ) : (
            adminUsers.map((adminUser) => (
              <article
                key={adminUser.id}
                aria-labelledby={`admin-user-${adminUser.id}`}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-[rgba(243,239,230,0.14)] bg-[#161412] p-5 transition-colors hover:border-[#F09D2B]/35 sm:flex-row sm:items-center"
              >
                <div className="flex items-center gap-3.5">
                  <span
                    aria-hidden="true"
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[rgba(243,239,230,0.14)] bg-[#0C0B0A] text-[#F09D2B]"
                  >
                    <UsersIcon className="h-5 w-5" />
                  </span>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2
                        id={`admin-user-${adminUser.id}`}
                        className="font-display text-base font-bold text-[#F3EFE6]"
                      >
                        {adminUser.name}
                      </h2>
                      <Badge variant={ADMIN_STATUS_VARIANT[adminUser.adminStatus] || 'neutral'}>
                        {adminUser.adminStatus}
                      </Badge>
                    </div>
                    <p className="font-mono-tabular text-xs text-[#C6C0B4]">{adminUser.email}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {adminUser.adminStatus !== 'APPROVED' && (
                    <Button
                      size="sm"
                      disabled={approveAdminMutation.isPending || rejectAdminMutation.isPending}
                      onClick={() =>
                        approveAdminMutation.mutate(adminUser.id, {
                          onSuccess: () => showSuccess(`Approved admin access for ${adminUser.email}.`),
                          onError: showError,
                        })
                      }
                    >
                      Approve
                    </Button>
                  )}
                  {adminUser.adminStatus !== 'REJECTED' && (
                    <Button
                      variant="danger"
                      size="sm"
                      disabled={approveAdminMutation.isPending || rejectAdminMutation.isPending}
                      onClick={() =>
                        rejectAdminMutation.mutate(adminUser.id, {
                          onSuccess: () => showSuccess(`Rejected admin access for ${adminUser.email}.`),
                          onError: showError,
                        })
                      }
                    >
                      Reject
                    </Button>
                  )}
                </div>
              </article>
            ))
          )}
        </div>
      )}

      <EventFormModal
        isOpen={formModalState.open}
        initialEvent={formModalState.event}
        onClose={() => setFormModalState({ open: false, event: null })}
        onSuccess={(saved) => {
          showSuccess(
            formModalState.event
              ? `Updated event "${saved.name}".`
              : `Created event "${saved.name}".`,
          );
          setFormModalState({ open: false, event: null });
        }}
      />

      <AddSeatsModal
        event={seatsTarget}
        isOpen={Boolean(seatsTarget)}
        onClose={() => setSeatsTarget(null)}
        onSuccess={(updated) => {
          showSuccess(
            `Updated seats for "${updated.name}" (${updated.seatsAvailable} available).`,
          );
          setSeatsTarget(null);
        }}
      />

      <Modal
        tone="obsidian"
        isOpen={Boolean(deleteTarget)}
        onClose={() => {
          if (!deleteMutation.isPending) setDeleteTarget(null);
        }}
        title="Delete Event"
      >
        {deleteTarget && (
          <div className="space-y-4 text-sm text-[#C6C0B4]">
            <p className="leading-relaxed">
              Are you sure you want to delete{' '}
              <span className="font-semibold text-[#F3EFE6]">{deleteTarget.name}</span>?
            </p>
            <p className="rounded-xl border border-[rgba(243,239,230,0.12)] bg-[#0C0B0A] p-3.5 text-xs leading-relaxed text-[#A19A8E]">
              This event will be soft-deleted from listings, and existing customer booking history will
              be preserved.
            </p>
            <div className="flex justify-end gap-2.5 border-t border-[rgba(243,239,230,0.10)] pt-4">
              <Button
                variant="secondary"
                onClick={() => setDeleteTarget(null)}
                disabled={deleteMutation.isPending}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                onClick={handleConfirmDelete}
                disabled={deleteMutation.isPending}
              >
                {deleteMutation.isPending ? 'Deleting...' : 'Confirm Delete'}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
