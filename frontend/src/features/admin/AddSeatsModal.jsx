import { useEffect, useState } from 'react';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import FormField from '../../components/ui/FormField.jsx';
import Modal from '../../components/ui/Modal.jsx';
import { normalizeApiError } from '../../lib/apiClient.js';
import { useAddSeatsMutation } from './useAdmin.js';

const SEAT_INCREMENT_PRESETS = [10, 25, 50, 100];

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
      tone="obsidian"
      isOpen={isOpen}
      onClose={() => {
        if (!addSeatsMutation.isPending) onClose?.();
      }}
      title="Add Seats"
    >
      <form noValidate onSubmit={handleSubmit} className="space-y-4">
        {serverError && <Alert variant="error">{serverError.message}</Alert>}

        <div className="rounded-xl border border-[rgba(243,239,230,0.14)] bg-[#0C0B0A] p-4 text-sm">
          <p className="font-display font-bold text-[#F3EFE6]">{event.name}</p>
          <p className="mt-1 font-mono-tabular text-xs text-[#C6C0B4]">
            Current seats available: {event.seatsAvailable}
          </p>
        </div>

        <div>
          <p className="mb-2 font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-[#A19A8E]">
            Quick Allocation Batch
          </p>
          <div className="grid grid-cols-4 gap-2">
            {SEAT_INCREMENT_PRESETS.map((amount) => {
              const selected = String(seatsInput).trim() === String(amount);
              return (
                <button
                  key={amount}
                  type="button"
                  disabled={addSeatsMutation.isPending}
                  onClick={() => {
                    setSeatsInput(String(amount));
                    if (validationError) setValidationError('');
                  }}
                  className={`rounded-lg border px-2.5 py-2 font-mono-tabular text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F09D2B] ${
                    selected
                      ? 'border-[#F09D2B] bg-[#F09D2B]/14 text-[#F09D2B]'
                      : 'border-[rgba(243,239,230,0.16)] bg-[#0C0B0A] text-[#C6C0B4] hover:border-[rgba(243,239,230,0.34)] hover:text-[#F3EFE6]'
                  }`}
                >
                  +{amount}
                </button>
              );
            })}
          </div>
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

        <div className="flex items-center justify-end gap-2.5 border-t border-[rgba(243,239,230,0.10)] pt-4">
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
