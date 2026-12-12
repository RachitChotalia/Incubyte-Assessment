import { useEffect, useState } from 'react';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import FormField from '../../components/ui/FormField.jsx';
import Modal from '../../components/ui/Modal.jsx';
import { normalizeApiError } from '../../lib/apiClient.js';
import FoyerPoster from '../events/FoyerPoster.jsx';
import { getCategoryTheme } from '../events/categoryTheme.js';
import {
  EVENT_CATEGORIES,
  formatCategoryLabel,
  parsePriceToCents,
} from '../events/filterUtils.js';
import { useCreateEventMutation, useUpdateEventMutation } from './useAdmin.js';

function toDateTimeLocalValue(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  const offsetMinutes = date.getTimezoneOffset();
  const local = new Date(date.getTime() - offsetMinutes * 60_000);
  return local.toISOString().slice(0, 16);
}

function getInitialValues(initialEvent) {
  if (!initialEvent) {
    return {
      eventCode: '',
      name: '',
      venue: '',
      category: 'concert',
      dateTime: '',
      ticketPrice: '',
      seatsAvailable: '',
    };
  }

  return {
    eventCode: initialEvent.eventCode || '',
    name: initialEvent.name || '',
    venue: initialEvent.venue || '',
    category: (initialEvent.category || 'concert').toLowerCase(),
    dateTime: toDateTimeLocalValue(initialEvent.dateTime),
    ticketPrice: String(initialEvent.ticketPrice ?? ''),
    seatsAvailable: String(initialEvent.seatsAvailable ?? ''),
  };
}

function validateEventForm(values) {
  const errors = {};
  if (!values.eventCode.trim()) errors.eventCode = 'Event code is required.';
  if (values.name.trim().length < 2) errors.name = 'Event name must be at least 2 characters.';
  if (values.venue.trim().length < 2) errors.venue = 'Venue must be at least 2 characters.';
  if (!values.category.trim()) errors.category = 'Category is required.';

  const parsedDate = new Date(values.dateTime);
  if (!values.dateTime || Number.isNaN(parsedDate.getTime())) {
    errors.dateTime = 'Valid event date and time is required.';
  }

  if (parsePriceToCents(values.ticketPrice) === null) {
    errors.ticketPrice = 'Enter a valid non-negative price (e.g. 49.99).';
  }

  const seatsTrimmed = String(values.seatsAvailable).trim();
  if (!/^\d+$/.test(seatsTrimmed)) {
    errors.seatsAvailable = 'Seats available must be a whole number (0 or greater).';
  }

  return errors;
}

/**
 * Shared create/edit event modal used by Admins (CRUD) and Organisers (submit for approval).
 */
export default function EventFormModal({
  isOpen,
  onClose,
  initialEvent = null,
  isOrganiserSubmission = false,
  onSuccess,
}) {
  const isEditMode = Boolean(initialEvent);
  const [values, setValues] = useState(() => getInitialValues(initialEvent));
  const [fieldErrors, setFieldErrors] = useState({});

  const createMutation = useCreateEventMutation();
  const updateMutation = useUpdateEventMutation();
  const activeMutation = isEditMode ? updateMutation : createMutation;
  const { reset: resetCreate } = createMutation;
  const { reset: resetUpdate } = updateMutation;

  useEffect(() => {
    if (!isOpen) return;
    setValues(getInitialValues(initialEvent));
    setFieldErrors({});
    resetCreate();
    resetUpdate();
  }, [initialEvent, isOpen, resetCreate, resetUpdate]);

  function updateField(field, nextValue) {
    setValues((prev) => ({ ...prev, [field]: nextValue }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
    }
    if (activeMutation.isError) {
      activeMutation.reset();
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    const errors = validateEventForm(values);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    const payload = {
      eventCode: values.eventCode.trim(),
      name: values.name.trim(),
      venue: values.venue.trim(),
      category: values.category.trim(),
      dateTime: new Date(values.dateTime).toISOString(),
      ticketPrice: values.ticketPrice.trim(),
      seatsAvailable: Number(values.seatsAvailable.trim()),
    };

    if (isEditMode) {
      updateMutation.mutate(
        { id: initialEvent.id, data: payload },
        { onSuccess: (updated) => onSuccess?.(updated) },
      );
    } else {
      createMutation.mutate(payload, {
        onSuccess: (created) => onSuccess?.(created),
      });
    }
  }

  const title = isEditMode
    ? 'Edit Event'
    : isOrganiserSubmission
      ? 'Submit Event for Approval'
      : 'Create Event';
  const submitLabel = isEditMode
    ? 'Save Changes'
    : isOrganiserSubmission
      ? 'Submit for Approval'
      : 'Save Event';
  const serverError = activeMutation.isError ? normalizeApiError(activeMutation.error) : null;
  const previewTheme = getCategoryTheme(values.category);
  const previewEvent = {
    id: initialEvent?.id || 'draft-preview',
    eventCode: values.eventCode || 'FOY-DRAFT',
    name: values.name || 'Live Programme Production',
    venue: values.venue || 'Main Stage',
    category: values.category || 'concert',
  };

  return (
    <Modal
      tone="obsidian"
      maxWidthClass="max-w-2xl"
      isOpen={isOpen}
      onClose={() => {
        if (!activeMutation.isPending) onClose?.();
      }}
      title={title}
    >
      <form noValidate onSubmit={handleSubmit} className="space-y-5">
        {serverError && <Alert variant="error">{serverError.message}</Alert>}

        {/* Live Poster Artwork Preview Strip */}
        <div className="flex items-center gap-4 rounded-xl border border-[rgba(243,239,230,0.14)] bg-[#0C0B0A] p-3.5">
          <div className="h-14 w-11 shrink-0 overflow-hidden rounded-lg border border-[rgba(243,239,230,0.16)]">
            <FoyerPoster event={previewEvent} variant="thumb" className="h-full w-full" />
          </div>
          <div className="min-w-0">
            <p className="font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-[#F09D2B]">
              Poster Palette · {formatCategoryLabel(values.category)}
            </p>
            <p className="mt-1 truncate text-xs text-[#C6C0B4]">{previewTheme.subtitle}</p>
          </div>
        </div>

        {/* Section 1: Programme Identity */}
        <div className="space-y-4">
          <p className="border-b border-[rgba(243,239,230,0.10)] pb-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-[#A19A8E]">
            01 · Programme Identity
          </p>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField
              id="event-code"
              label="Event Code"
              placeholder="EVT-2027-01"
              value={values.eventCode}
              onChange={(e) => updateField('eventCode', e.target.value)}
              error={fieldErrors.eventCode}
              disabled={activeMutation.isPending}
            />

            <div>
              <label htmlFor="event-category" className="block text-sm font-medium text-[#C6C0B4]">
                Category
              </label>
              <select
                id="event-category"
                value={values.category}
                onChange={(e) => updateField('category', e.target.value)}
                disabled={activeMutation.isPending}
                className="mt-1.5 block h-10 w-full rounded-lg border border-[rgba(243,239,230,0.18)] bg-[#0C0B0A] px-3 py-2 text-sm text-[#F3EFE6] transition-colors hover:border-[rgba(243,239,230,0.34)] focus:border-[#F09D2B] focus:outline-none focus:ring-2 focus:ring-[#F09D2B]/20 disabled:cursor-not-allowed disabled:bg-[#161412] disabled:text-[#A19A8E]"
              >
                {EVENT_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {formatCategoryLabel(category)}
                  </option>
                ))}
              </select>
              {fieldErrors.category && (
                <p className="mt-1.5 text-xs font-medium text-[#EF5350]">{fieldErrors.category}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField
              id="event-name"
              label="Event Name"
              placeholder="Midnight Jazz Night"
              value={values.name}
              onChange={(e) => updateField('name', e.target.value)}
              error={fieldErrors.name}
              disabled={activeMutation.isPending}
            />

            <FormField
              id="event-venue"
              label="Venue"
              placeholder="Blue Note Club"
              value={values.venue}
              onChange={(e) => updateField('venue', e.target.value)}
              error={fieldErrors.venue}
              disabled={activeMutation.isPending}
            />
          </div>
        </div>

        {/* Section 2: Schedule & Inventory */}
        <div className="space-y-4">
          <p className="border-b border-[rgba(243,239,230,0.10)] pb-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-[#A19A8E]">
            02 · Schedule &amp; Inventory
          </p>

          <FormField
            id="event-datetime"
            label="Date & Time"
            type="datetime-local"
            value={values.dateTime}
            onChange={(e) => updateField('dateTime', e.target.value)}
            error={fieldErrors.dateTime}
            disabled={activeMutation.isPending}
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField
              id="event-price"
              label="Ticket Price (₹)"
              placeholder="499.00"
              value={values.ticketPrice}
              onChange={(e) => updateField('ticketPrice', e.target.value)}
              error={fieldErrors.ticketPrice}
              disabled={activeMutation.isPending}
            />

            <FormField
              id="event-seats"
              label="Seats Available"
              type="number"
              placeholder="100"
              value={values.seatsAvailable}
              onChange={(e) => updateField('seatsAvailable', e.target.value)}
              error={fieldErrors.seatsAvailable}
              disabled={activeMutation.isPending}
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-[rgba(243,239,230,0.10)] pt-4">
          <Button
            type="button"
            variant="secondary"
            onClick={onClose}
            disabled={activeMutation.isPending}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={activeMutation.isPending}>
            {activeMutation.isPending ? 'Saving...' : submitLabel}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
