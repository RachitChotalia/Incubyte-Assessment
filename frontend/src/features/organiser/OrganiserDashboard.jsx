import { useState } from 'react';
import Alert from '../../components/ui/Alert.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';
import Spinner from '../../components/ui/Spinner.jsx';
import { normalizeApiError } from '../../lib/apiClient.js';
import { useAuth } from '../auth/useAuth.js';
import EventFormModal from '../admin/EventFormModal.jsx';
import { useMyOrganiserEventsQuery } from '../admin/useAdmin.js';
import {
  formatCategoryLabel,
  formatEventDateTime,
  formatTicketPrice,
} from '../events/filterUtils.js';

const APPROVAL_BADGE_VARIANT = {
  APPROVED: 'success',
  PENDING: 'warning',
  REJECTED: 'danger',
};

/**
 * Organiser portal allowing event proposals and approval-status tracking.
 */
export default function OrganiserDashboard() {
  const { isOrganiser } = useAuth();
  const [modalOpen, setModalOpen] = useState(false);
  const [submissionNotice, setSubmissionNotice] = useState('');
  const myEventsQuery = useMyOrganiserEventsQuery({ enabled: isOrganiser });
  const submissions = myEventsQuery.data ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-600">
          Events you submit remain pending until reviewed and approved by a platform Admin.
        </p>
        <Button
          onClick={() => {
            setSubmissionNotice('');
            setModalOpen(true);
          }}
        >
          Submit Event for Approval
        </Button>
      </div>

      {submissionNotice && <Alert variant="success">{submissionNotice}</Alert>}

      {myEventsQuery.isLoading ? (
        <div className="flex justify-center rounded-2xl border border-slate-200 bg-white p-8">
          <Spinner label="Loading your event submissions..." />
        </div>
      ) : myEventsQuery.isError ? (
        <Alert variant="error">{normalizeApiError(myEventsQuery.error).message}</Alert>
      ) : submissions.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
          You have not submitted any events yet.
        </div>
      ) : (
        <div className="space-y-4">
          {submissions.map((event) => (
            <article
              key={event.id}
              aria-labelledby={`org-evt-${event.id}`}
              className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={APPROVAL_BADGE_VARIANT[event.approvalStatus] || 'neutral'}>
                    {event.approvalStatus}
                  </Badge>
                  <Badge variant="info">{formatCategoryLabel(event.category)}</Badge>
                  <span className="font-mono text-xs text-slate-500">{event.eventCode}</span>
                </div>
                <h2 id={`org-evt-${event.id}`} className="text-lg font-semibold text-slate-900">
                  {event.name}
                </h2>
                <p className="text-sm text-slate-600">
                  {event.venue} &middot; {formatEventDateTime(event.dateTime)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-lg font-bold text-slate-900">
                  {formatTicketPrice(event.ticketPrice)}
                </p>
                <p className="text-xs text-slate-500">{event.seatsAvailable} seats</p>
              </div>
            </article>
          ))}
        </div>
      )}

      <EventFormModal
        isOpen={modalOpen}
        isOrganiserSubmission
        onClose={() => setModalOpen(false)}
        onSuccess={(created) => {
          setModalOpen(false);
          setSubmissionNotice(
            `Event "${created.name}" submitted and is pending Admin approval.`,
          );
        }}
      />
    </div>
  );
}
