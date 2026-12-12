import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../../src/App.jsx';
import { apiClient } from '../../src/lib/apiClient.js';
import { createAppQueryClient, queryKeys } from '../../src/lib/queryClient.js';

vi.mock('../../src/lib/apiClient.js', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    apiClient: {
      get: vi.fn(),
      post: vi.fn(),
      setCsrfToken: vi.fn(),
      clearCsrfToken: vi.fn(),
      getCsrfToken: vi.fn(),
      setUnauthorizedHandler: vi.fn(),
    },
  };
});

function renderAppAt(initialEntries, preloadedUser) {
  const queryClient = createAppQueryClient({ disableRetry: true });
  if (preloadedUser !== undefined) {
    queryClient.setQueryData(queryKeys.auth.me, preloadedUser);
  }

  return {
    queryClient,
    ...render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={initialEntries}>
          <AppRoutes />
        </MemoryRouter>
      </QueryClientProvider>,
    ),
  };
}

describe('Protected Routes & Auth-Aware Navigation (Chapter 10)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows loading state while /auth/me resolves instead of prematurely redirecting', async () => {
    let resolveMe;
    apiClient.get.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveMe = resolve;
        }),
    );

    renderAppAt(['/my-bookings']);

    expect(screen.getByText(/checking session/i)).toBeInTheDocument();

    resolveMe({
      data: {
        user: { id: 'u1', name: 'Alice', email: 'alice@example.com', role: 'CUSTOMER' },
      },
    });

    expect(
      await screen.findByRole('heading', { name: /my bookings/i }),
    ).toBeInTheDocument();
  });

  it('redirects unauthenticated users from /my-bookings and /admin to /login', async () => {
    apiClient.get.mockRejectedValue({ response: { status: 401 } });

    const bookingsRender = renderAppAt(['/my-bookings']);
    expect(await screen.findByRole('heading', { name: /sign in/i })).toBeInTheDocument();
    bookingsRender.unmount();

    const adminRender = renderAppAt(['/admin']);
    expect(await screen.findByRole('heading', { name: /sign in/i })).toBeInTheDocument();
    adminRender.unmount();
  });

  it('blocks non-admin customers on /admin with Access Denied and hides Admin nav link', () => {
    renderAppAt(['/admin'], {
      id: 'u1',
      name: 'Alice Customer',
      email: 'alice@example.com',
      role: 'CUSTOMER',
    });

    expect(screen.getByRole('heading', { name: /access denied/i })).toBeInTheDocument();
    const nav = screen.getByRole('navigation', { name: /main navigation/i });
    expect(within(nav).getByRole('link', { name: /my bookings/i })).toBeInTheDocument();
    expect(within(nav).queryByRole('link', { name: /admin/i })).not.toBeInTheDocument();
  });

  it('allows ADMIN users into /admin and handles Sign Out cleanly', async () => {
    const user = userEvent.setup();
    apiClient.post.mockResolvedValueOnce({ data: { message: 'Logged out successfully' } });

    const { queryClient } = renderAppAt(['/admin'], {
      id: 'a1',
      name: 'Admin User',
      email: 'admin@example.com',
      role: 'ADMIN',
    });

    expect(screen.getByRole('heading', { name: /admin dashboard/i })).toBeInTheDocument();
    const nav = screen.getByRole('navigation', { name: /main navigation/i });
    expect(within(nav).getByRole('link', { name: /admin/i })).toBeInTheDocument();

    await user.click(within(nav).getByRole('button', { name: /sign out/i }));

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith('/auth/logout');
    });
    expect(apiClient.clearCsrfToken).toHaveBeenCalled();
    expect(queryClient.getQueryData(queryKeys.auth.me)).toBeNull();
    expect(await screen.findByRole('heading', { name: /sign in/i })).toBeInTheDocument();
  });

  it('redirects already-authenticated users away from /login and /register', () => {
    const user = {
      id: 'u1',
      name: 'Alice',
      email: 'alice@example.com',
      role: 'CUSTOMER',
    };

    const loginRender = renderAppAt(['/login'], user);
    expect(screen.getByRole('heading', { name: /event ticket booking/i })).toBeInTheDocument();
    loginRender.unmount();

    renderAppAt(['/register'], user);
    expect(screen.getByRole('heading', { name: /event ticket booking/i })).toBeInTheDocument();
  });
});
