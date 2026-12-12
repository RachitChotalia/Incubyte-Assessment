import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../../src/App.jsx';
import EventDetailModal from '../../src/features/events/EventDetailModal.jsx';
import { apiClient } from '../../src/lib/apiClient.js';
import { createAppQueryClient, queryKeys } from '../../src/lib/queryClient.js';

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

const LOW_SEAT_EVENT = {
  id: 'evt-low-9',
  eventCode: 'THEA-09',
  name: 'The Glass Stage Play',
  venue: 'Grand Civic Theatre',
  category: 'theatre',
  dateTime: '2028-09-15T20:00:00.000Z',
  ticketPrice: '60.00',
  seatsAvailable: 8,
};

describe('Event Details Widescreen Split Architecture (Chapter 5)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('renders urgency status, capacity bar, and pricing breakdown inside EventDetailModal', async () => {
    const queryClient = createAppQueryClient({ disableRetry: true });
    queryClient.setQueryData(queryKeys.auth.me, SAMPLE_CUSTOMER);
    apiClient.get.mockResolvedValueOnce({ data: { event: LOW_SEAT_EVENT } });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <EventDetailModal
            event={LOW_SEAT_EVENT}
            isOpen
            onClose={vi.fn()}
            onBook={vi.fn()}
          />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('SELLING FAST')).toBeInTheDocument();
    expect(within(dialog).getByRole('progressbar')).toBeInTheDocument();
    expect(within(dialog).getByText('₹60.00')).toBeInTheDocument();
    expect(within(dialog).getByRole('link', { name: /open full page/i })).toHaveAttribute(
      'href',
      `/events/${LOW_SEAT_EVENT.id}`,
    );
  });

  it('renders dedicated /events/:id split page with sticky Booking Dock and triggers BookModal', async () => {
    const user = userEvent.setup();
    apiClient.get.mockImplementation((url) => {
      if (url === `/events/${LOW_SEAT_EVENT.id}`) {
        return Promise.resolve({ data: { event: LOW_SEAT_EVENT } });
      }
      return Promise.resolve({ data: {} });
    });

    const queryClient = createAppQueryClient({ disableRetry: true });
    queryClient.setQueryData(queryKeys.auth.me, SAMPLE_CUSTOMER);

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={[`/events/${LOW_SEAT_EVENT.id}`]}>
          <AppRoutes />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(
      await screen.findByRole('heading', { name: /the glass stage play/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/grand civic theatre/i)).toBeInTheDocument();
    expect(screen.getByText('SELLING FAST')).toBeInTheDocument();

    await waitFor(() => {
      expect(apiClient.get).toHaveBeenCalledWith(`/events/${LOW_SEAT_EVENT.id}`);
    });

    await user.click(screen.getByRole('button', { name: /book tickets/i }));
    const bookDialog = await screen.findByRole('dialog');
    expect(within(bookDialog).getByRole('heading', { name: /book tickets/i })).toBeInTheDocument();
  });

  it('redirects unauthenticated visitors on /events/:id cleanly to /login', async () => {
    apiClient.get.mockRejectedValue({ response: { status: 401 } });
    const queryClient = createAppQueryClient({ disableRetry: true });
    queryClient.setQueryData(queryKeys.auth.me, null);

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={[`/events/${LOW_SEAT_EVENT.id}`]}>
          <AppRoutes />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByRole('heading', { name: /sign in/i })).toBeInTheDocument();
  });
});
