import { useState } from 'react';
import Alert from '../../components/ui/Alert.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';
import Modal from '../../components/ui/Modal.jsx';
import Spinner from '../../components/ui/Spinner.jsx';
import { normalizeApiError } from '../../lib/apiClient.js';
import { useAuth } from '../auth/useAuth.js';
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

export default function AdminDashboard() {
  const { isAdmin, isMasterAdmin } = useAuth();
  const [activeTab, setActiveTab] = useState('events');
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Badge variant={isMasterAdmin ? 'info' : 'neutral'}>
            {isMasterAdmin ? 'Master Admin' : 'Admin'}
          </Badge>
          <span className="text-sm text-slate-600">
            {isMasterAdmin
              ? 'Full platform event control & admin approval authority'
              : 'Event inventory & organiser submission approvals'}
          </span>
        </div>

        <Button
          onClick={() => {
            setFeedback(null);
            setFormModalState({ open: true, event: null });
          }}
        >
          Create Event
        </Button>
      </div>

      {feedback && <Alert variant={feedback.variant}>{feedback.message}</Alert>}

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('events')}
          className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
            activeTab === 'events'
              ? 'bg-indigo-600 text-white'
              : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          Manage Events ({publishedEvents.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('approvals')}
          className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
            activeTab === 'approvals'
              ? 'bg-indigo-600 text-white'
              : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          Event Approvals ({pendingEvents.length})
        </button>

        {isMasterAdmin && (
          <button
            type="button"
            onClick={() => setActiveTab('admins')}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
              activeTab === 'admins'
                ? 'bg-indigo-600 text-white'
                : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            Admin Approvals ({pendingAdminCount})
          </button>
        )}
      </div>

      {activeTab === 'events' && (
        <div className="space-y-4">
          {eventsQuery.isLoading ? (
            <div className="flex justify-center rounded-2xl border border-slate-200 bg-white p-8">
              <Spinner label="Loading managed events..." />
            </div>
          ) : eventsQuery.isError ? (
            <Alert variant="error">{normalizeApiError(eventsQuery.error).message}</Alert>
          ) : publishedEvents.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
              No active published events yet. Click Create Event to publish one.
            </div>
          ) : (
            publishedEvents.map((event) => {
              const started = hasEventStarted(event.dateTime);
              const soldOut = event.seatsAvailable <= 0;
              return (
                <article
                  key={event.id}
                  aria-labelledby={`admin-evt-${event.id}`}
                  className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="info">{formatCategoryLabel(event.category)}</Badge>
                      <span className="font-mono text-xs text-slate-500">{event.eventCode}</span>
                      {started && <Badge variant="warning">Started</Badge>}
                      {!started && soldOut && <Badge variant="danger">Sold Out</Badge>}
                    </div>
                    <h2 id={`admin-evt-${event.id}`} className="text-lg font-semibold text-slate-900">
                      {event.name}
                    </h2>
                    <p className="text-sm text-slate-600">
                      {event.venue} &middot; {formatEventDateTime(event.dateTime)}
                    </p>
                    <p className="text-sm font-medium text-slate-800">
                      {formatTicketPrice(event.ticketPrice)} &middot; {event.seatsAvailable} seats available
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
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
            })
          )}
        </div>
      )}

      {activeTab === 'approvals' && (
        <div className="space-y-4">
          {pendingEventsQuery.isLoading ? (
            <div className="flex justify-center rounded-2xl border border-slate-200 bg-white p-8">
              <Spinner label="Loading pending event approvals..." />
            </div>
          ) : pendingEventsQuery.isError ? (
            <Alert variant="error">{normalizeApiError(pendingEventsQuery.error).message}</Alert>
          ) : pendingEvents.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
              No organiser events pending approval.
            </div>
          ) : (
            pendingEvents.map((event) => (
              <article
                key={event.id}
                aria-labelledby={`pending-evt-${event.id}`}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="warning">PENDING APPROVAL</Badge>
                    <Badge variant="info">{formatCategoryLabel(event.category)}</Badge>
                    <span className="font-mono text-xs text-slate-500">{event.eventCode}</span>
                  </div>
                  <h2 id={`pending-evt-${event.id}`} className="text-lg font-semibold text-slate-900">
                    {event.name}
                  </h2>
                  <p className="text-sm text-slate-600">
                    {event.venue} &middot; {formatEventDateTime(event.dateTime)}
                  </p>
                  <p className="text-sm text-slate-700">
                    {formatTicketPrice(event.ticketPrice)} &middot; {event.seatsAvailable} seats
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
            ))
          )}
        </div>
      )}

      {activeTab === 'admins' && isMasterAdmin && (
        <div className="space-y-4">
          {adminUsersQuery.isLoading ? (
            <div className="flex justify-center rounded-2xl border border-slate-200 bg-white p-8">
              <Spinner label="Loading admin accounts..." />
            </div>
          ) : adminUsersQuery.isError ? (
            <Alert variant="error">{normalizeApiError(adminUsersQuery.error).message}</Alert>
          ) : adminUsers.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
              No administrator access requests yet.
            </div>
          ) : (
            adminUsers.map((adminUser) => (
              <article
                key={adminUser.id}
                aria-labelledby={`admin-user-${adminUser.id}`}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <h2 id={`admin-user-${adminUser.id}`} className="text-base font-semibold text-slate-900">
                      {adminUser.name}
                    </h2>
                    <Badge variant={ADMIN_STATUS_VARIANT[adminUser.adminStatus] || 'neutral'}>
                      {adminUser.adminStatus}
                    </Badge>
                  </div>
                  <p className="text-sm text-slate-600">{adminUser.email}</p>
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
        isOpen={Boolean(deleteTarget)}
        onClose={() => {
          if (!deleteMutation.isPending) setDeleteTarget(null);
        }}
        title="Delete Event"
      >
        {deleteTarget && (
          <div className="space-y-4 text-sm text-slate-700">
            <p>
              Are you sure you want to delete{' '}
              <span className="font-semibold text-slate-900">{deleteTarget.name}</span>?
            </p>
            <p className="text-xs text-slate-500">
              This event will be soft-deleted from listings, and existing customer booking history will be preserved.
            </p>
            <div className="flex justify-end gap-2 pt-2">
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
