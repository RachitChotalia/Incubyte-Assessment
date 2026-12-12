import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '../../src/lib/apiClient.js';
import { createAppQueryClient, queryKeys } from '../../src/lib/queryClient.js';
import MyBookingsPage from '../../src/pages/MyBookingsPage.jsx';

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

const SAMPLE_BOOKINGS = [
  {
    id: 'bk-confirmed',
    userId: 'user-1',
    eventId: 'evt-1',
    tickets: 2,
    unitPrice: '45.50',
    totalPrice: '91.00',
    status: 'CONFIRMED',
    bookedAt: '2026-12-12T10:00:00.000Z',
    cancelledAt: null,
    event: {
      id: 'evt-1',
      eventCode: 'JAZZ-01',
      name: 'Midnight Jazz Night',
      venue: 'Blue Note Club',
      category: 'concert',
      dateTime: '2028-06-15T19:30:00.000Z',
      ticketPrice: '45.50',
      seatsAvailable: 98,
      isDeleted: false,
    },
  },
  {
    id: 'bk-cancelled',
    userId: 'user-1',
    eventId: 'evt-2',
    tickets: 1,
    unitPrice: '80.00',
    totalPrice: '80.00',
    status: 'CANCELLED',
    bookedAt: '2026-12-11T09:00:00.000Z',
    cancelledAt: '2026-12-11T12:00:00.000Z',
    event: {
      id: 'evt-2',
      eventCode: 'DEL-01',
      name: 'Archived Orchestra Gala',
      venue: 'Grand Hall',
      category: 'concert',
      dateTime: '2028-07-01T18:00:00.000Z',
      ticketPrice: '80.00',
      seatsAvailable: 50,
      isDeleted: true,
    },
  },
  {
    id: 'bk-past',
    userId: 'user-1',
    eventId: 'evt-3',
    tickets: 3,
    unitPrice: '20.00',
    totalPrice: '60.00',
    status: 'CONFIRMED',
    bookedAt: '2020-01-01T09:00:00.000Z',
    cancelledAt: null,
    event: {
      id: 'evt-3',
      eventCode: 'PAST-01',
      name: 'Completed Tech Summit',
      venue: 'Convention Hall',
      category: 'conference',
      dateTime: '2020-01-10T10:00:00.000Z',
      ticketPrice: '20.00',
      seatsAvailable: 10,
      isDeleted: false,
    },
  },
];

function renderMyBookings() {
  const queryClient = createAppQueryClient({ disableRetry: true });
  queryClient.setQueryData(queryKeys.auth.me, SAMPLE_CUSTOMER);

  return {
    queryClient,
    ...render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/my-bookings']}>
          <Routes>
            <Route path="/my-bookings" element={<MyBookingsPage />} />
            <Route path="/" element={<h1>Home Events</h1>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    ),
  };
}

describe('My Bookings & Cancellation UI (Chapter 12)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('renders booking history with historical prices, preserved deleted-event metadata, and Cancel only on upcoming confirmed bookings', async () => {
    apiClient.get.mockResolvedValueOnce({ data: { bookings: SAMPLE_BOOKINGS } });

    renderMyBookings();

    expect(await screen.findByText('Midnight Jazz Night')).toBeInTheDocument();
    expect(apiClient.get).toHaveBeenCalledWith('/bookings/me');

    const upcomingCard = screen.getByRole('article', { name: /midnight jazz night/i });
    expect(within(upcomingCard).getByText('₹91.00')).toBeInTheDocument();
    expect(within(upcomingCard).getByText('2 tickets (₹45.50 each)')).toBeInTheDocument();
    expect(within(upcomingCard).getByText('CONFIRMED')).toBeInTheDocument();
    expect(
      within(upcomingCard).getByRole('button', { name: /cancel booking/i }),
    ).toBeEnabled();

    const deletedCard = screen.getByRole('article', { name: /archived orchestra gala/i });
    expect(within(deletedCard).getByText('₹80.00')).toBeInTheDocument();
    expect(within(deletedCard).getByText('CANCELLED')).toBeInTheDocument();
    expect(within(deletedCard).getByText(/event removed/i)).toBeInTheDocument();
    expect(
      within(deletedCard).queryByRole('button', { name: /cancel booking/i }),
    ).not.toBeInTheDocument();

    const pastCard = screen.getByRole('article', { name: /completed tech summit/i });
    expect(within(pastCard).getByText('₹60.00')).toBeInTheDocument();
    expect(within(pastCard).getByText(/event started/i)).toBeInTheDocument();
    expect(
      within(pastCard).queryByRole('button', { name: /cancel booking/i }),
    ).not.toBeInTheDocument();
  });

  it('filters bookings by status tabs cleanly', async () => {
    const user = userEvent.setup();
    apiClient.get.mockResolvedValueOnce({ data: { bookings: SAMPLE_BOOKINGS } });

    renderMyBookings();
    expect(await screen.findByText('Midnight Jazz Night')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^cancelled \(1\)$/i }));
    expect(screen.getByText('Archived Orchestra Gala')).toBeInTheDocument();
    expect(screen.queryByText('Midnight Jazz Night')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^confirmed \(2\)$/i }));
    expect(screen.getByText('Midnight Jazz Night')).toBeInTheDocument();
    expect(screen.queryByText('Archived Orchestra Gala')).not.toBeInTheDocument();
  });

  it('cancels an upcoming confirmed booking after modal confirmation and invalidates bookings/events', async () => {
    const user = userEvent.setup();
    const cancelledBooking = {
      ...SAMPLE_BOOKINGS[0],
      status: 'CANCELLED',
      cancelledAt: '2026-12-12T12:00:00.000Z',
    };

    apiClient.get
      .mockResolvedValueOnce({ data: { bookings: [SAMPLE_BOOKINGS[0]] } })
      .mockResolvedValueOnce({ data: { bookings: [cancelledBooking] } });
    apiClient.post.mockResolvedValueOnce({ data: { booking: cancelledBooking } });

    const { queryClient } = renderMyBookings();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

    expect(await screen.findByText('Midnight Jazz Night')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /cancel booking/i }));

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(/midnight jazz night/i)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: /confirm cancellation/i }));

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith('/bookings/bk-confirmed/cancel');
    });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(await screen.findByRole('status')).toHaveTextContent(/booking cancelled/i);
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.bookings.me });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.events.all });
    expect(await screen.findByText('CANCELLED')).toBeInTheDocument();
  });

  it('shows server error alert when cancellation fails and supports empty state CTA', async () => {
    const user = userEvent.setup();
    apiClient.get.mockResolvedValueOnce({ data: { bookings: [SAMPLE_BOOKINGS[0]] } });
    apiClient.post.mockRejectedValueOnce({
      response: {
        status: 400,
        data: { error: { message: 'Cannot cancel booking after the event has started' } },
      },
    });

    renderMyBookings();

    expect(await screen.findByText('Midnight Jazz Night')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /cancel booking/i }));
    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: /confirm cancellation/i }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Cannot cancel booking after the event has started',
    );
  });

  it('shows empty state with link back to Browse Events when user has no bookings', async () => {
    const user = userEvent.setup();
    apiClient.get
      .mockRejectedValueOnce({
        response: { status: 500, data: { error: { message: 'Failed to load bookings' } } },
      })
      .mockResolvedValueOnce({ data: { bookings: [] } });

    renderMyBookings();

    expect(await screen.findByRole('alert')).toHaveTextContent('Failed to load bookings');
    await user.click(screen.getByRole('button', { name: /try again/i }));

    expect(await screen.findByText(/no bookings yet/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /browse events/i })).toHaveAttribute('href', '/');
  });

  it('displays patron wallet identity, supports Upcoming/Past tabs, and renders physical stub metadata', async () => {
    const user = userEvent.setup();
    apiClient.get.mockResolvedValueOnce({ data: { bookings: SAMPLE_BOOKINGS } });

    renderMyBookings();

    expect(await screen.findByText('Midnight Jazz Night')).toBeInTheDocument();
    expect(screen.getByText(/alice@example\.com/i)).toBeInTheDocument();

    const upcomingCard = screen.getByRole('article', { name: /midnight jazz night/i });
    expect(within(upcomingCard).getByText(/VALID ENTRY/i)).toBeInTheDocument();
    expect(within(upcomingCard).getByText(/PASS · #/i)).toBeInTheDocument();

    const cancelledCard = screen.getByRole('article', { name: /archived orchestra gala/i });
    expect(within(cancelledCard).getByText(/ADMISSION VOID/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^upcoming \(1\)$/i }));
    expect(screen.getByText('Midnight Jazz Night')).toBeInTheDocument();
    expect(screen.queryByText('Completed Tech Summit')).not.toBeInTheDocument();
    expect(screen.queryByText('Archived Orchestra Gala')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^past \(1\)$/i }));
    expect(screen.getByText('Completed Tech Summit')).toBeInTheDocument();
    expect(screen.queryByText('Midnight Jazz Night')).not.toBeInTheDocument();
  });
});
