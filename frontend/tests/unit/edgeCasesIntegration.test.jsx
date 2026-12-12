import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../../src/App.jsx';
import { getSafeRedirectPath } from '../../src/components/routing/GuestOnlyRoute.jsx';
import AddSeatsModal from '../../src/features/admin/AddSeatsModal.jsx';
import EventFormModal from '../../src/features/admin/EventFormModal.jsx';
import BookModal from '../../src/features/bookings/BookModal.jsx';
import { apiClient, createApiClient } from '../../src/lib/apiClient.js';
import { createAppQueryClient, queryClient as singletonQueryClient, queryKeys } from '../../src/lib/queryClient.js';

describe('Frontend Security, Validation & Edge-Case Integration (Chapter 14)', () => {
  const originalAdapter = apiClient.defaults.adapter;

  beforeEach(() => {
    vi.restoreAllMocks();
    singletonQueryClient.clear();
  });

  afterEach(() => {
    apiClient.defaults.adapter = originalAdapter;
    singletonQueryClient.clear();
    vi.restoreAllMocks();
  });

  it('prevents open-redirect attacks in GuestOnlyRoute redirect helper', () => {
    expect(getSafeRedirectPath('/my-bookings')).toBe('/my-bookings');
    expect(getSafeRedirectPath('//evil.example.com')).toBe('/');
    expect(getSafeRedirectPath('https://evil.example.com')).toBe('/');
    expect(getSafeRedirectPath(null)).toBe('/');
  });

  it('integrates real createApiClient CSRF attachment with Axios adapter without network calls', async () => {
    const adapter = vi.fn(async (config) => {
      if (config.url === '/auth/csrf') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: { csrfToken: 'adapter-csrf-token' },
        };
      }
      if (config.url === '/events/evt-1/book') {
        return {
          status: 201,
          statusText: 'Created',
          headers: {},
          config,
          data: {
            booking: {
              id: 'bk-real',
              tickets: config.data ? JSON.parse(config.data).tickets : 1,
              totalPrice: '50.00',
              status: 'CONFIRMED',
            },
            csrfToken: 'rotated-csrf-token',
          },
        };
      }
      return { status: 404, statusText: 'Not Found', headers: {}, config, data: {} };
    });

    const client = createApiClient({ adapter });
    const bookingRes = await client.post(
      '/events/evt-1/book',
      { tickets: 2 },
      { headers: { 'Idempotency-Key': 'key-123' } },
    );

    expect(bookingRes.status).toBe(201);
    expect(adapter).toHaveBeenCalledTimes(2);
    expect(adapter.mock.calls[1][0].headers['X-CSRF-Token']).toBe('adapter-csrf-token');
    expect(adapter.mock.calls[1][0].headers['Idempotency-Key']).toBe('key-123');
    expect(client.getCsrfToken()).toBe('rotated-csrf-token');
  });

  it('clears session and redirects protected routes on real 401 Unauthorized API response without trailing loop', async () => {
    singletonQueryClient.setQueryData(queryKeys.auth.me, {
      id: 'u1',
      name: 'Alice',
      email: 'alice@example.com',
      role: 'CUSTOMER',
    });

    const requestUrls = [];
    apiClient.defaults.adapter = async (config) => {
      requestUrls.push(config.url);
      const err = new Error('Unauthorized');
      err.response = {
        status: 401,
        data: { error: { code: 'UNAUTHORIZED', message: 'Invalid or expired session' } },
      };
      throw err;
    };

    render(
      <QueryClientProvider client={singletonQueryClient}>
        <MemoryRouter initialEntries={['/my-bookings']}>
          <AppRoutes />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByRole('heading', { name: /sign in/i })).toBeInTheDocument();
    expect(singletonQueryClient.getQueryData(queryKeys.auth.me)).toBeNull();
    expect(requestUrls).toEqual(['/bookings/me']);
  });

  it('validates EventFormModal and AddSeatsModal edge inputs and surfaces server conflict errors', async () => {
    const user = userEvent.setup();
    const postSpy = vi.spyOn(apiClient, 'post').mockRejectedValueOnce({
      response: {
        status: 409,
        data: { error: { message: 'Event code already exists' } },
      },
    });
    const queryClient = createAppQueryClient({ disableRetry: true });

    render(
      <QueryClientProvider client={queryClient}>
        <EventFormModal isOpen onClose={vi.fn()} onSuccess={vi.fn()} />
      </QueryClientProvider>,
    );

    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: /save event/i }));
    expect(within(dialog).getByText(/event code is required/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/event name must be at least 2 characters/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/valid non-negative price/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/whole number/i)).toBeInTheDocument();
    expect(postSpy).not.toHaveBeenCalled();

    await user.type(within(dialog).getByLabelText(/event code/i), 'DUP-01');
    await user.type(within(dialog).getByLabelText(/event name/i), 'Duplicate Event');
    await user.type(within(dialog).getByLabelText(/venue/i), 'Hall A');
    await user.type(within(dialog).getByLabelText(/date & time/i), '2028-10-01T18:00');
    await user.type(within(dialog).getByLabelText(/ticket price/i), '25.00');
    await user.type(within(dialog).getByLabelText(/seats available/i), '10');
    await user.click(within(dialog).getByRole('button', { name: /save event/i }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Event code already exists',
    );
  });

  it('validates AddSeatsModal and BookModal invalid whole numbers and started events', async () => {
    const user = userEvent.setup();
    const postSpy = vi.spyOn(apiClient, 'post');
    const queryClient = createAppQueryClient({ disableRetry: true });
    const sampleEvent = {
      id: 'evt-edge',
      name: 'Edge Case Event',
      venue: 'Main Hall',
      dateTime: '2028-10-01T18:00:00.000Z',
      ticketPrice: '30.00',
      seatsAvailable: 5,
    };

    const { rerender } = render(
      <QueryClientProvider client={queryClient}>
        <AddSeatsModal event={sampleEvent} isOpen onClose={vi.fn()} onSuccess={vi.fn()} />
      </QueryClientProvider>,
    );

    const seatsInput = screen.getByLabelText(/additional seats/i);
    await user.clear(seatsInput);
    await user.type(seatsInput, '0');
    await user.click(screen.getByRole('button', { name: /confirm add seats/i }));
    expect(screen.getByText(/whole number of at least 1 seat/i)).toBeInTheDocument();
    expect(postSpy).not.toHaveBeenCalled();

    rerender(
      <QueryClientProvider client={queryClient}>
        <BookModal
          event={{ ...sampleEvent, dateTime: '2020-01-01T00:00:00.000Z' }}
          isOpen
          onClose={vi.fn()}
          onBooked={vi.fn()}
        />
      </QueryClientProvider>,
    );

    await user.click(screen.getByRole('button', { name: /confirm booking/i }));
    expect(screen.getByText(/already started/i)).toBeInTheDocument();
    expect(postSpy).not.toHaveBeenCalled();
  });

  it('redirects Admin Sign Out to /admin/login via main Navbar', async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, 'get').mockResolvedValue({ data: { events: [] } });
    vi.spyOn(apiClient, 'post').mockResolvedValueOnce({ data: { message: 'Logged out' } });

    const queryClient = createAppQueryClient({ disableRetry: true });
    queryClient.setQueryData(queryKeys.auth.me, {
      id: 'admin-1',
      name: 'Platform Admin',
      email: 'admin@example.com',
      role: 'ADMIN',
      adminStatus: 'APPROVED',
    });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/admin']}>
          <AppRoutes />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await user.click(screen.getByRole('button', { name: /sign out/i }));
    expect(await screen.findByRole('heading', { name: /admin portal sign in/i })).toBeInTheDocument();
  });
});
