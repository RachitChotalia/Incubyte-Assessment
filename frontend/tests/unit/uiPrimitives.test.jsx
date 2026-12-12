import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import Alert from '../../src/components/ui/Alert.jsx';
import Badge from '../../src/components/ui/Badge.jsx';
import Button from '../../src/components/ui/Button.jsx';
import Modal from '../../src/components/ui/Modal.jsx';
import Spinner from '../../src/components/ui/Spinner.jsx';

describe('UI primitives (Button, Alert, Badge, Spinner, Modal)', () => {
  it('renders Button variants and respects disabled and click handlers', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();

    const { rerender } = render(
      <Button variant="primary" size="md" onClick={onClick}>
        Book Now
      </Button>,
    );
    await user.click(screen.getByRole('button', { name: /book now/i }));
    expect(onClick).toHaveBeenCalledTimes(1);

    rerender(
      <Button variant="danger" size="sm" disabled onClick={onClick}>
        Cancel
      </Button>,
    );
    expect(screen.getByRole('button', { name: /cancel/i })).toBeDisabled();
  });

  it('renders Alert, Badge, and Spinner with appropriate accessibility roles', () => {
    render(
      <>
        <Alert variant="error" title="Booking Failed">
          Sold out
        </Alert>
        <Alert variant="success">Confirmed</Alert>
        <Badge variant="success">Confirmed</Badge>
        <Spinner label="Loading events..." />
      </>,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Booking FailedSold out');
    expect(screen.getByText('Confirmed', { selector: 'div' })).toBeInTheDocument();
    expect(screen.getByText('Confirmed', { selector: 'span' })).toBeInTheDocument();
    expect(screen.getAllByRole('status')).toHaveLength(2);
    expect(screen.getByText('Loading events...')).toBeInTheDocument();
  });

  it('opens and closes Modal via close button, backdrop click, and Escape key', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    const { rerender } = render(
      <Modal isOpen={false} onClose={onClose} title="Hidden Modal">
        Hidden content
      </Modal>,
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    rerender(
      <Modal isOpen onClose={onClose} title="Book Tickets">
        <p>Select seats</p>
      </Modal>,
    );

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent('Book Tickets');
    expect(dialog).toHaveTextContent('Select seats');
    expect(dialog).toHaveAttribute('data-lenis-prevent');
    expect(document.body.style.overflow).toBe('hidden');
    expect(screen.getByTestId('modal-scroll-body')).toHaveAttribute('data-lenis-prevent');

    await user.click(screen.getByRole('button', { name: /close modal/i }));
    await user.keyboard('{Escape}');
    await user.click(dialog);

    expect(onClose).toHaveBeenCalledTimes(3);

    rerender(
      <Modal isOpen={false} onClose={onClose} title="Book Tickets">
        <p>Select seats</p>
      </Modal>,
    );
    expect(document.body.style.overflow).toBe('');
  });
});
