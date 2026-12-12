import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '../../src/lib/apiClient.js';
import { createAppQueryClient, queryKeys } from '../../src/lib/queryClient.js';
import EventsPage from '../../src/pages/EventsPage.jsx';

vi.mock('../../src/lib/apiClient.js', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    apiClient: {
      get: vi.fn(),
      post: vi.fn(),
      put: vi.fn(),
      delete: vi.fn(),
      setCsrfToken: vi.fn(),
      clearCsrfToken: vi.fn(),
      getCsrfToken: vi.fn(),
      setUnauthorizedHandler: vi.fn(),
    },
  };
});

const SAMPLE_CUSTOMER = {
  id: 'user-1',
  name: 'Alice',
  email: 'alice@example.com',
  role: 'CUSTOMER',
};

const UPCOMING_EVENT = {
  id: 'evt-100',
  eventCode: 'JAZZ-100',
  name: 'Midnight Jazz Night',
  venue: 'Blue Note Club',
  category: 'concert',
  dateTime: '2028-06-15T19:30:00.000Z',
  ticketPrice: '19.99',
  seatsAvailable: 4,
};

function renderBookingCatalog() {
  const queryClient = createAppQueryClient({ disableRetry: true });
  queryClient.setQueryData(queryKeys.auth.me, SAMPLE_CUSTOMER);

  return {
    queryClient,
    ...render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/']}>
          <Routes>
            <Route path="/" element={<EventsPage />} />
            <Route path="/my-bookings" element={<h1>My Bookings Destination</h1>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    ),
  };
}

describe('Ticket Booking Flow (Chapter 12)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('opens BookModal with exact cent-based total preview and validates ticket counts client-side', async () => {
    const user = userEvent.setup();
    apiClient.get.mockResolvedValueOnce({ data: { events: [UPCOMING_EVENT] } });

    renderBookingCatalog();

    expect(await screen.findByText('Midnight Jazz Night')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /book tickets/i }));

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: /book tickets/i })).toBeInTheDocument();
    expect(within(dialog).getAllByText('₹19.99')).toHaveLength(2);

    const ticketInput = within(dialog).getByLabelText(/number of tickets/i);
    await user.clear(ticketInput);
    await user.type(ticketInput, '3');
    expect(within(dialog).getByText('₹59.97')).toBeInTheDocument();

    // Rejects exceeding available seats (4)
    await user.clear(ticketInput);
    await user.type(ticketInput, '5');
    await user.click(within(dialog).getByRole('button', { name: /confirm booking/i }));
    expect(within(dialog).getByText(/only 4 seats available/i)).toBeInTheDocument();
    expect(apiClient.post).not.toHaveBeenCalled();

    // Rejects non-positive / zero quantities
    await user.clear(ticketInput);
    await user.type(ticketInput, '0');
    await user.click(within(dialog).getByRole('button', { name: /confirm booking/i }));
    expect(within(dialog).getByText(/whole number of at least 1/i)).toBeInTheDocument();
    expect(apiClient.post).not.toHaveBeenCalled();
  });

  it('submits POST /events/:id/book with Idempotency-Key, closes modal, shows confirmation, and refreshes events', async () => {
    const user = userEvent.setup();
    apiClient.get
      .mockResolvedValueOnce({ data: { events: [UPCOMING_EVENT] } })
      .mockResolvedValueOnce({
        data: { events: [{ ...UPCOMING_EVENT, seatsAvailable: 2 }] },
      });
    apiClient.post.mockResolvedValueOnce({
      data: {
        booking: {
          id: 'bk-1',
          eventId: UPCOMING_EVENT.id,
          tickets: 2,
          unitPrice: '19.99',
          totalPrice: '39.98',
          status: 'CONFIRMED',
          bookedAt: '2026-12-12T10:00:00.000Z',
          event: { ...UPCOMING_EVENT, seatsAvailable: 2 },
        },
      },
    });

    renderBookingCatalog();

    expect(await screen.findByText('Midnight Jazz Night')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /book tickets/i }));

    const dialog = screen.getByRole('dialog');
    const ticketInput = within(dialog).getByLabelText(/number of tickets/i);
    await user.clear(ticketInput);
    await user.type(ticketInput, '2');
    await user.click(within(dialog).getByRole('button', { name: /confirm booking/i }));

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith(
        `/events/${UPCOMING_EVENT.id}/book`,
        { tickets: 2 },
        expect.objectContaining({
          headers: expect.objectContaining({
            'Idempotency-Key': expect.any(String),
          }),
        }),
      );
    });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(await screen.findByRole('status')).toHaveTextContent(/booking confirmed/i);
    expect(screen.getByRole('link', { name: /view my bookings/i })).toHaveAttribute(
      'href',
      '/my-bookings',
    );
    expect(await screen.findByText(/2 seats available/i)).toBeInTheDocument();
  });

  it('shows server 409 error without optimistic success and invalidates events on insufficient seats', async () => {
    const user = userEvent.setup();
    apiClient.get
      .mockResolvedValueOnce({ data: { events: [UPCOMING_EVENT] } })
      .mockResolvedValueOnce({
        data: { events: [{ ...UPCOMING_EVENT, seatsAvailable: 0 }] },
      });
    apiClient.post.mockRejectedValueOnce({
      response: {
        status: 409,
        data: { error: { code: 'CONFLICT', message: 'Insufficient seats available' } },
      },
    });

    renderBookingCatalog();

    expect(await screen.findByText('Midnight Jazz Night')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /book tickets/i }));

    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: /confirm booking/i }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Insufficient seats available',
    );
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(await screen.findByText('Sold Out')).toBeInTheDocument();
  });

  it('adjusts ticket quantity via accessible stepper controls bounded between 1 and available seats', async () => {
    const user = userEvent.setup();
    apiClient.get.mockResolvedValueOnce({ data: { events: [UPCOMING_EVENT] } });

    renderBookingCatalog();

    expect(await screen.findByText('Midnight Jazz Night')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /book tickets/i }));

    const dialog = screen.getByRole('dialog');
    const decreaseBtn = within(dialog).getByRole('button', { name: /decrease tickets/i });
    const increaseBtn = within(dialog).getByRole('button', { name: /increase tickets/i });
    const ticketInput = within(dialog).getByLabelText(/number of tickets/i);

    expect(decreaseBtn).toBeDisabled();
    expect(increaseBtn).toBeEnabled();
    expect(ticketInput).toHaveValue(1);

    await user.click(increaseBtn);
    expect(ticketInput).toHaveValue(2);
    expect(within(dialog).getByText('₹39.98')).toBeInTheDocument();
    expect(decreaseBtn).toBeEnabled();

    await user.click(increaseBtn);
    await user.click(increaseBtn);
    expect(ticketInput).toHaveValue(4);
    expect(increaseBtn).toBeDisabled();

    await user.click(decreaseBtn);
    expect(ticketInput).toHaveValue(3);
    expect(increaseBtn).toBeEnabled();
  });

  it('supports tactile allocation pass presets and renders zero-fee itemized monospace receipt', async () => {
    const user = userEvent.setup();
    apiClient.get.mockResolvedValueOnce({ data: { events: [UPCOMING_EVENT] } });

    renderBookingCatalog();

    expect(await screen.findByText('Midnight Jazz Night')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /book tickets/i }));

    const dialog = screen.getByRole('dialog');
    const pairButton = within(dialog).getByRole('radio', { name: /pair pass/i });
    await user.click(pairButton);

    expect(within(dialog).getByLabelText(/number of tickets/i)).toHaveValue(2);
    expect(within(dialog).getByText('₹39.98')).toBeInTheDocument();
    expect(within(dialog).getByText('₹0.00')).toBeInTheDocument();
  });
});
