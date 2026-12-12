import { useEffect, useState } from 'react';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import FormField from '../../components/ui/FormField.jsx';
import Modal from '../../components/ui/Modal.jsx';
import { normalizeApiError } from '../../lib/apiClient.js';
import { useAddSeatsMutation } from './useAdmin.js';

/**
 * Atomic inventory increment modal for Admin / Master Admin users.
 */
export default function AddSeatsModal({ event, isOpen, onClose, onSuccess }) {
  const [seatsInput, setSeatsInput] = useState('10');
  const [validationError, setValidationError] = useState('');
  const addSeatsMutation = useAddSeatsMutation();
  const { reset } = addSeatsMutation;

  useEffect(() => {
    if (!isOpen) return;
    setSeatsInput('10');
    setValidationError('');
    reset();
  }, [event?.id, isOpen, reset]);

  if (!event) return null;

  function handleSubmit(e) {
    e.preventDefault();
    const trimmed = String(seatsInput ?? '').trim();
    if (!/^\d+$/.test(trimmed) || Number(trimmed) < 1) {
      setValidationError('Enter a whole number of at least 1 seat.');
      return;
    }

    setValidationError('');
    addSeatsMutation.mutate(
      { id: event.id, seats: Number(trimmed) },
      {
        onSuccess: (updatedEvent) => {
          onSuccess?.(updatedEvent);
        },
      },
    );
  }

  const serverError = addSeatsMutation.isError ? normalizeApiError(addSeatsMutation.error) : null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => {
        if (!addSeatsMutation.isPending) onClose?.();
      }}
      title="Add Seats"
    >
      <form noValidate onSubmit={handleSubmit} className="space-y-4">
        {serverError && <Alert variant="error">{serverError.message}</Alert>}

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm">
          <p className="font-semibold text-slate-900">{event.name}</p>
          <p className="text-slate-600">Current seats available: {event.seatsAvailable}</p>
        </div>

        <FormField
          id="add-seats-count"
          label="Additional Seats"
          type="number"
          value={seatsInput}
          onChange={(e) => {
            setSeatsInput(e.target.value);
            if (validationError) setValidationError('');
          }}
          error={validationError}
          disabled={addSeatsMutation.isPending}
        />

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="secondary"
            onClick={onClose}
            disabled={addSeatsMutation.isPending}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={addSeatsMutation.isPending}>
            {addSeatsMutation.isPending ? 'Adding...' : 'Confirm Add Seats'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
