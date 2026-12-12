import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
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

function LocationDisplay() {
  const location = useLocation();
  return <div data-testid="location-search">{location.search}</div>;
}

function renderEventsPage({ initialEntry = '/', user = null } = {}) {
  const queryClient = createAppQueryClient({ disableRetry: true });
  queryClient.setQueryData(queryKeys.auth.me, user);

  return {
    queryClient,
    ...render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={[initialEntry]}>
          <Routes>
            <Route
              path="/"
              element={
                <>
                  <EventsPage />
                  <LocationDisplay />
                </>
              }
            />
            <Route path="/login" element={<h1>Sign In</h1>} />
            <Route path="/register" element={<h1>Create Account</h1>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    ),
  };
}

const SAMPLE_CUSTOMER = {
  id: 'user-1',
  name: 'Alice',
  email: 'alice@example.com',
  role: 'CUSTOMER',
};

const SAMPLE_EVENTS = [
  {
    id: 'evt-1',
    eventCode: 'CONC-01',
    name: 'Midnight Jazz Night',
    venue: 'Blue Note Club',
    category: 'concert',
    dateTime: '2028-06-15T19:30:00.000Z',
    ticketPrice: '45.50',
    seatsAvailable: 120,
  },
  {
    id: 'evt-2',
    eventCode: 'SOLD-01',
    name: 'Championship Arena Finals',
    venue: 'National Arena',
    category: 'sports',
    dateTime: '2028-07-01T18:00:00.000Z',
    ticketPrice: '80.00',
    seatsAvailable: 0,
  },
  {
    id: 'evt-3',
    eventCode: 'PAST-01',
    name: 'Morning Tech Workshop',
    venue: 'Hall A',
    category: 'conference',
    dateTime: '2020-01-10T10:00:00.000Z',
    ticketPrice: '25.00',
    seatsAvailable: 10,
  },
];

describe('Event Discovery & Search UI (Chapter 11)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('prompts unauthenticated visitors to sign in without firing protected /events requests', () => {
    renderEventsPage({ user: null });

    expect(screen.getByRole('heading', { name: /event ticket booking/i })).toBeInTheDocument();
    expect(screen.getByText(/sign in to browse upcoming events/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /sign in/i })).toHaveAttribute('href', '/login');
    expect(screen.getByRole('link', { name: /create account/i })).toHaveAttribute(
      'href',
      '/register',
    );
    expect(apiClient.get).not.toHaveBeenCalled();
  });

  it('loads upcoming events for authenticated users and disables Book on sold-out or started events', async () => {
    apiClient.get.mockResolvedValueOnce({ data: { events: SAMPLE_EVENTS } });

    renderEventsPage({ user: SAMPLE_CUSTOMER });

    expect(await screen.findByText('Midnight Jazz Night')).toBeInTheDocument();
    expect(apiClient.get).toHaveBeenCalledWith('/events');

    const jazzCard = screen.getByRole('article', { name: /midnight jazz night/i });
    expect(within(jazzCard).getByText('₹45.50')).toBeInTheDocument();
    expect(within(jazzCard).getByText(/blue note club/i)).toBeInTheDocument();
    expect(within(jazzCard).getByText(/120 seats available/i)).toBeInTheDocument();
    expect(within(jazzCard).getByRole('button', { name: /book/i })).toBeEnabled();

    const soldCard = screen.getByRole('article', { name: /championship arena finals/i });
    expect(within(soldCard).getByText(/sold out/i)).toBeInTheDocument();
    expect(within(soldCard).getByRole('button', { name: /book/i })).toBeDisabled();

    const pastCard = screen.getByRole('article', { name: /morning tech workshop/i });
    expect(within(pastCard).getByText(/started/i)).toBeInTheDocument();
    expect(within(pastCard).getByRole('button', { name: /book/i })).toBeDisabled();
  });

  it('hydrates search filters from URL params on mount and calls /events/search', async () => {
    apiClient.get.mockResolvedValueOnce({ data: { events: [SAMPLE_EVENTS[0]] } });

    renderEventsPage({
      initialEntry: '/?category=concert&minPrice=20.00',
      user: SAMPLE_CUSTOMER,
    });

    expect(await screen.findByText('Midnight Jazz Night')).toBeInTheDocument();
    expect(apiClient.get).toHaveBeenCalledWith('/events/search', {
      params: { category: 'concert', minPrice: '20.00' },
    });
    expect(screen.getByLabelText(/category/i)).toHaveValue('concert');
    expect(screen.getByLabelText(/min price/i)).toHaveValue('20.00');
  });

  it('submits search & filter criteria, updates URL params, and clears back to /events', async () => {
    const user = userEvent.setup();
    apiClient.get
      .mockResolvedValueOnce({ data: { events: SAMPLE_EVENTS } })
      .mockResolvedValueOnce({ data: { events: [SAMPLE_EVENTS[0]] } });

    renderEventsPage({ user: SAMPLE_CUSTOMER });
    expect(await screen.findByText('Midnight Jazz Night')).toBeInTheDocument();
    expect(screen.getByText('Championship Arena Finals')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/^search$/i), 'Jazz');
    await user.selectOptions(screen.getByLabelText(/category/i), 'concert');
    await user.type(screen.getByLabelText(/venue/i), 'Blue Note');
    await user.type(screen.getByLabelText(/min price/i), '10');
    await user.type(screen.getByLabelText(/max price/i), '90');
    await user.click(screen.getByRole('button', { name: /apply filters/i }));

    await waitFor(() => {
      expect(apiClient.get).toHaveBeenCalledWith('/events/search', {
        params: {
          q: 'Jazz',
          category: 'concert',
          venue: 'Blue Note',
          minPrice: '10',
          maxPrice: '90',
        },
      });
    });

    expect(screen.getByTestId('location-search')).toHaveTextContent(
      'q=Jazz&venue=Blue+Note&category=concert&minPrice=10&maxPrice=90',
    );
    await waitFor(() => {
      expect(screen.queryByText('Championship Arena Finals')).not.toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /clear filters/i }));

    await waitFor(() => {
      expect(screen.getByTestId('location-search')).toHaveTextContent(/^$/);
    });
    expect(await screen.findByText('Championship Arena Finals')).toBeInTheDocument();
    expect(apiClient.get).toHaveBeenCalledTimes(2);
  });

  it('validates conflicting filter bounds client-side before sending invalid search requests', async () => {
    const user = userEvent.setup();
    apiClient.get.mockResolvedValueOnce({ data: { events: SAMPLE_EVENTS } });

    renderEventsPage({ user: SAMPLE_CUSTOMER });
    expect(await screen.findByText('Midnight Jazz Night')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/min price/i), '150');
    await user.type(screen.getByLabelText(/max price/i), '50');
    await user.click(screen.getByRole('button', { name: /apply filters/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/less than or equal/i);
    expect(apiClient.get).toHaveBeenCalledTimes(1);
  });

  it('handles empty search results and API error recovery with retry', async () => {
    const user = userEvent.setup();
    apiClient.get
      .mockRejectedValueOnce({
        response: { status: 500, data: { error: { message: 'Catalog temporarily unavailable' } } },
      })
      .mockResolvedValueOnce({ data: { events: [] } });

    renderEventsPage({ user: SAMPLE_CUSTOMER });

    expect(await screen.findByRole('alert')).toHaveTextContent('Catalog temporarily unavailable');
    await user.click(screen.getByRole('button', { name: /try again/i }));

    expect(await screen.findByText(/no upcoming events found/i)).toBeInTheDocument();
  });

  it('shows filtered empty state with Clear Filters CTA and low-availability badge', async () => {
    const user = userEvent.setup();
    apiClient.get
      .mockResolvedValueOnce({ data: { events: [] } })
      .mockResolvedValueOnce({
        data: {
          events: [
            {
              id: 'evt-low',
              eventCode: 'THEA-01',
              name: 'Chamber Play',
              venue: 'Playhouse',
              category: 'theatre',
              dateTime: '2028-09-12T19:00:00.000Z',
              ticketPrice: '55.00',
              seatsAvailable: 5,
            },
          ],
        },
      });

    renderEventsPage({ initialEntry: '/?q=nonexistent', user: SAMPLE_CUSTOMER });

    expect(await screen.findByText(/no upcoming events found/i)).toBeInTheDocument();
    const emptyResetButtons = screen.getAllByRole('button', { name: /clear filters/i });
    await user.click(emptyResetButtons[emptyResetButtons.length - 1]);

    expect(await screen.findByText('Chamber Play')).toBeInTheDocument();
    expect(screen.getByText(/5 seats available \(low\)/i)).toBeInTheDocument();
  });

  it('toggles the secondary date/venue/price filter tray via its button control', async () => {
    const user = userEvent.setup();
    apiClient.get.mockResolvedValueOnce({ data: { events: SAMPLE_EVENTS } });

    renderEventsPage({ user: SAMPLE_CUSTOMER });
    expect(await screen.findByText('Midnight Jazz Night')).toBeInTheDocument();

    const toggleButton = screen.getByRole('button', { name: /hide filters/i });
    expect(toggleButton).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByLabelText(/venue/i)).toBeInTheDocument();

    await user.click(toggleButton);
    expect(screen.getByRole('button', { name: /more filters/i })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    expect(screen.queryByLabelText(/venue/i)).not.toBeInTheDocument();
  });

  it('filters events directly via quick category navigation pills', async () => {
    const user = userEvent.setup();
    apiClient.get
      .mockResolvedValueOnce({ data: { events: SAMPLE_EVENTS } })
      .mockResolvedValueOnce({ data: { events: [SAMPLE_EVENTS[1]] } });

    renderEventsPage({ user: SAMPLE_CUSTOMER });
    expect(await screen.findByText('Midnight Jazz Night')).toBeInTheDocument();

    const quickNav = screen.getByRole('group', { name: /quick categories/i });
    await user.click(within(quickNav).getByRole('button', { name: /^sports$/i }));

    await waitFor(() => {
      expect(apiClient.get).toHaveBeenCalledWith('/events/search', {
        params: { category: 'sports' },
      });
    });
    expect(screen.getByTestId('location-search')).toHaveTextContent('category=sports');
    expect(await screen.findByText('Championship Arena Finals')).toBeInTheDocument();
  });

  it('opens an immersive Event Details modal backed by /events/:id and transitions to booking', async () => {
    const user = userEvent.setup();
    apiClient.get.mockImplementation((url) => {
      if (url === '/events') {
        return Promise.resolve({ data: { events: [SAMPLE_EVENTS[0]] } });
      }
      if (url === `/events/${SAMPLE_EVENTS[0].id}`) {
        return Promise.resolve({ data: { event: SAMPLE_EVENTS[0] } });
      }
      return Promise.resolve({ data: {} });
    });

    renderEventsPage({ user: SAMPLE_CUSTOMER });
    expect(await screen.findByText('Midnight Jazz Night')).toBeInTheDocument();

    const jazzCard = screen.getByRole('article', { name: /midnight jazz night/i });
    await user.click(within(jazzCard).getByRole('button', { name: /view details/i }));

    const detailDialog = await screen.findByRole('dialog');
    expect(within(detailDialog).getByText('Midnight Jazz Night')).toBeInTheDocument();
    expect(within(detailDialog).getByText(/blue note club/i)).toBeInTheDocument();

    await waitFor(() => {
      expect(apiClient.get).toHaveBeenCalledWith(`/events/${SAMPLE_EVENTS[0].id}`);
    });

    await user.click(within(detailDialog).getByRole('button', { name: /book tickets/i }));

    const bookDialog = await screen.findByRole('dialog');
    expect(within(bookDialog).getByRole('heading', { name: /book tickets/i })).toBeInTheDocument();
  });

  it('cycles featured marquee shows in Act I hero and filters via Act IV Category Directory', async () => {
    const user = userEvent.setup();
    apiClient.get
      .mockResolvedValueOnce({ data: { events: SAMPLE_EVENTS } })
      .mockResolvedValueOnce({ data: { events: [SAMPLE_EVENTS[1]] } });

    renderEventsPage({ user: SAMPLE_CUSTOMER });
    expect(await screen.findByText('Midnight Jazz Night')).toBeInTheDocument();

    const marqueeNav = screen.getByRole('group', { name: /featured stage switcher/i });
    const stageButtons = within(marqueeNav).getAllByRole('button');
    expect(stageButtons.length).toBeGreaterThanOrEqual(2);
    await user.click(stageButtons[1]);

    expect(screen.getByTestId('hero-marquee-stage')).toHaveTextContent(/championship arena finals/i);

    const directory = screen.getByRole('region', { name: /stage disciplines/i });
    await user.click(within(directory).getByRole('button', { name: /sports/i }));

    await waitFor(() => {
      expect(apiClient.get).toHaveBeenCalledWith('/events/search', {
        params: { category: 'sports' },
      });
    });
  });

  it('displays dismissible active filter chips, supports client-side sorting, and switches between Timetable and Poster Gallery views', async () => {
    const user = userEvent.setup();
    apiClient.get
      .mockResolvedValueOnce({ data: { events: SAMPLE_EVENTS } })
      .mockResolvedValueOnce({ data: { events: [SAMPLE_EVENTS[0]] } });

    renderEventsPage({
      initialEntry: '/?category=concert&minPrice=20.00',
      user: SAMPLE_CUSTOMER,
    });

    expect(await screen.findByText('Midnight Jazz Night')).toBeInTheDocument();

    // Active filter chips appear and individual chip removal updates URL/search
    const chipGroup = screen.getByRole('list', { name: /active filters/i });
    expect(within(chipGroup).getByText(/category: concert/i)).toBeInTheDocument();
    expect(within(chipGroup).getByText(/min price: ₹20\.00/i)).toBeInTheDocument();

    await user.click(
      within(chipGroup).getByRole('button', { name: /remove lower price bound/i }),
    );
    await waitFor(() => {
      expect(screen.getByTestId('location-search')).toHaveTextContent('category=concert');
      expect(screen.getByTestId('location-search')).not.toHaveTextContent('minPrice=');
    });

    // View mode toggle between Poster Gallery and Timetable
    const galleryToggle = screen.getByRole('button', { name: /poster gallery/i });
    const timetableToggle = screen.getByRole('button', { name: /timetable/i });
    expect(galleryToggle).toHaveAttribute('aria-pressed', 'true');
    await user.click(timetableToggle);
    expect(timetableToggle).toHaveAttribute('aria-pressed', 'true');
    await user.click(galleryToggle);
    expect(galleryToggle).toHaveAttribute('aria-pressed', 'true');

    // Client-side sort option control works cleanly
    const sortSelect = screen.getByLabelText(/sort/i);
    await user.selectOptions(sortSelect, 'price-desc');
    expect(sortSelect).toHaveValue('price-desc');
  });
});
