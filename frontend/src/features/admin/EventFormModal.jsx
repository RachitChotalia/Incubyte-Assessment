import { useEffect, useState } from 'react';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import FormField from '../../components/ui/FormField.jsx';
import Modal from '../../components/ui/Modal.jsx';
import { normalizeApiError } from '../../lib/apiClient.js';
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

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => {
        if (!activeMutation.isPending) onClose?.();
      }}
      title={title}
    >
      <form noValidate onSubmit={handleSubmit} className="space-y-4">
        {serverError && <Alert variant="error">{serverError.message}</Alert>}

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
            <label htmlFor="event-category" className="block text-sm font-medium text-slate-700">
              Category
            </label>
            <select
              id="event-category"
              value={values.category}
              onChange={(e) => updateField('category', e.target.value)}
              disabled={activeMutation.isPending}
              className="mt-1 block h-[38px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
            >
              {EVENT_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {formatCategoryLabel(category)}
                </option>
              ))}
            </select>
            {fieldErrors.category && (
              <p className="mt-1 text-xs font-medium text-rose-600">{fieldErrors.category}</p>
            )}
          </div>
        </div>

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
            label="Ticket Price ($)"
            placeholder="49.99"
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

        <div className="flex items-center justify-end gap-2 pt-2">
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
