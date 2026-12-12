import { useState } from 'react';
import { AnimatePresence } from 'motion/react';
import Alert from '../../components/ui/Alert.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';
import { CalendarIcon, MapPinIcon, PlusIcon } from '../../components/ui/Icons.jsx';
import RollingNumber from '../../components/ui/RollingNumber.jsx';
import { RowListSkeleton } from '../../components/ui/Skeleton.jsx';
import Toast from '../../components/ui/Toast.jsx';
import { normalizeApiError } from '../../lib/apiClient.js';
import { useAuth } from '../auth/useAuth.js';
import EventFormModal from '../admin/EventFormModal.jsx';
import { useMyOrganiserEventsQuery } from '../admin/useAdmin.js';
import FoyerPoster from '../events/FoyerPoster.jsx';
import { getCategoryTheme } from '../events/categoryTheme.js';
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

  const approvedCount = submissions.filter((e) => e.approvalStatus === 'APPROVED').length;
  const pendingCount = submissions.filter((e) => e.approvalStatus === 'PENDING').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[rgba(243,239,230,0.14)] bg-[#161412] p-5">
        <p className="text-sm text-[#C6C0B4]">
          Events you submit remain pending until reviewed and approved by a platform Admin.
        </p>
        <Button
          onClick={() => {
            setSubmissionNotice('');
            setModalOpen(true);
          }}
        >
          <PlusIcon className="h-4 w-4" />
          <span>Submit Event for Approval</span>
        </Button>
      </div>

      {submissions.length > 0 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-[rgba(243,239,230,0.12)] bg-[#161412] px-5 py-4">
            <p className="font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-[#A19A8E]">
              Total Submissions
            </p>
            <p className="mt-1.5 font-mono-tabular text-3xl font-bold text-[#F3EFE6]">
              <RollingNumber value={submissions.length} />
            </p>
          </div>
          <div className="rounded-2xl border border-[rgba(243,239,230,0.12)] bg-[#161412] px-5 py-4">
            <p className="font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-[#A19A8E]">
              Live Approved
            </p>
            <p className="mt-1.5 font-mono-tabular text-3xl font-bold text-[#4ADE80]">
              <RollingNumber value={approvedCount} />
            </p>
          </div>
          <div className="rounded-2xl border border-[rgba(243,239,230,0.12)] bg-[#161412] px-5 py-4">
            <p className="font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-[#A19A8E]">
              Pending Review
            </p>
            <p className="mt-1.5 font-mono-tabular text-3xl font-bold text-[#F09D2B]">
              <RollingNumber value={pendingCount} />
            </p>
          </div>
        </div>
      )}

      <AnimatePresence>
        {submissionNotice && (
          <Toast
            variant="success"
            title="Submission Received"
            onDismiss={() => setSubmissionNotice('')}
          >
            {submissionNotice}
          </Toast>
        )}
      </AnimatePresence>

      {myEventsQuery.isLoading ? (
        <RowListSkeleton label="Loading your event submissions..." />
      ) : myEventsQuery.isError ? (
        <Alert variant="error">{normalizeApiError(myEventsQuery.error).message}</Alert>
      ) : submissions.length === 0 ? (
        <div className="rounded-2xl border border-[rgba(243,239,230,0.14)] bg-[#161412] p-12 text-center text-sm text-[#C6C0B4]">
          You have not submitted any events yet.
        </div>
      ) : (
        <div className="space-y-4">
          {submissions.map((event) => {
            const theme = getCategoryTheme(event.category);
            const CategoryIcon = theme.Icon;
            return (
              <article
                key={event.id}
                aria-labelledby={`org-evt-${event.id}`}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-[rgba(243,239,230,0.14)] bg-[#161412] p-5 transition-colors hover:border-[#F09D2B]/35 sm:flex-row sm:items-center"
              >
                <div className="flex items-start gap-4">
                  <div className="hidden h-16 w-12 shrink-0 overflow-hidden rounded-lg border border-[rgba(243,239,230,0.16)] sm:block">
                    <FoyerPoster event={event} variant="thumb" className="h-full w-full" />
                  </div>
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={APPROVAL_BADGE_VARIANT[event.approvalStatus] || 'neutral'}>
                        {event.approvalStatus}
                      </Badge>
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
                      id={`org-evt-${event.id}`}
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
                  </div>
                </div>
                <div className="rounded-xl border border-[rgba(243,239,230,0.14)] bg-[#0C0B0A] px-4 py-2.5 text-right sm:shrink-0">
                  <p className="font-mono-tabular text-lg font-bold text-[#F3EFE6]">
                    {formatTicketPrice(event.ticketPrice)}
                  </p>
                  <p className="font-mono-tabular text-xs text-[#A19A8E]">
                    {event.seatsAvailable} seats
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <EventFormModal
        isOpen={modalOpen}
        isOrganiserSubmission
        onClose={() => setModalOpen(false)}
        onSuccess={(created) => {
          setModalOpen(false);
          setSubmissionNotice(
            `Submitted "${created.name}" (${created.eventCode}). Pending Admin approval before public listing.`,
          );
        }}
      />
    </div>
  );
}
