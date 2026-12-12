import Modal from '../../components/ui/Modal.jsx';
import EventDossierContent from './EventDossierContent.jsx';
import { useEventDetailQuery } from './useEvents.js';

/**
 * Editorial split-architecture event dossier modal backed by live `GET /api/events/:id`.
 */
export default function EventDetailModal({ event, isOpen, onClose, onBook }) {
  const detailQuery = useEventDetailQuery(event?.id, {
    enabled: isOpen && Boolean(event?.id),
  });

  if (!event) return null;

  const liveEvent = detailQuery.data ?? event;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={liveEvent.name}
      maxWidthClass="max-w-4xl"
      tone="obsidian"
    >
      <EventDossierContent
        event={liveEvent}
        onBook={onBook}
        onClose={onClose}
        compact
        showFullPageLink
        showPageTitle={false}
      />
    </Modal>
  );
}
