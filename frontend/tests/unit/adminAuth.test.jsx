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
      put: vi.fn(),
      delete: vi.fn(),
      setCsrfToken: vi.fn(),
      clearCsrfToken: vi.fn(),
      getCsrfToken: vi.fn(),
      setUnauthorizedHandler: vi.fn(),
    },
  };
});

function renderAt(initialEntries, preloadedUser = null) {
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

describe('Admin Portal Auth, Organiser Signup & Role Guards (Chapter 13)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('allows registering as an Event Organiser via /register and routes cleanly', async () => {
    const user = userEvent.setup();
    apiClient.get.mockResolvedValue({ data: { events: [] } });
    apiClient.post.mockResolvedValueOnce({
      data: {
        user: {
          id: 'org-1',
          name: 'Olivia Organiser',
          email: 'olivia@example.com',
          role: 'ORGANISER',
        },
        csrfToken: 'csrf-org',
      },
    });

    const { queryClient } = renderAt(['/register'], null);

    await user.type(screen.getByLabelText(/full name/i), 'Olivia Organiser');
    await user.type(screen.getByLabelText(/^email/i), 'olivia@example.com');
    await user.selectOptions(screen.getByLabelText(/account type/i), 'ORGANISER');
    await user.type(screen.getByLabelText(/^password$/i), 'Password123!');
    await user.type(screen.getByLabelText(/confirm password/i), 'Password123!');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith('/auth/register', {
        name: 'Olivia Organiser',
        email: 'olivia@example.com',
        password: 'Password123!',
        role: 'ORGANISER',
      });
    });

    expect(queryClient.getQueryData(queryKeys.auth.me)).toMatchObject({ role: 'ORGANISER' });
    expect(await screen.findByRole('heading', { name: /event ticket booking/i })).toBeInTheDocument();
    const nav = screen.getByRole('navigation', { name: /main navigation/i });
    expect(within(nav).getByRole('link', { name: /organiser/i })).toHaveAttribute('href', '/organiser');
  });

  it('authenticates MASTER_ADMIN via separate /admin/login portal and shows pending approval error cleanly', async () => {
    const user = userEvent.setup();
    apiClient.get.mockResolvedValue({ data: { events: [], admins: [] } });
    apiClient.post
      .mockRejectedValueOnce({
        response: {
          status: 403,
          data: { error: { message: 'Your admin account is pending Master Admin approval' } },
        },
      })
      .mockResolvedValueOnce({
        data: {
          user: {
            id: 'master-1',
            name: 'Master Admin',
            email: 'master@eventbook.local',
            role: 'MASTER_ADMIN',
            adminStatus: 'APPROVED',
          },
          csrfToken: 'csrf-master',
        },
      });

    renderAt(['/admin/login'], null);

    expect(screen.getByRole('heading', { name: /admin portal sign in/i })).toBeInTheDocument();
    await user.type(screen.getByLabelText(/email/i), 'pending@example.com');
    await user.type(screen.getByLabelText(/password/i), 'Password123!');
    await user.click(screen.getByRole('button', { name: /sign in to admin portal/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Your admin account is pending Master Admin approval',
    );

    await user.clear(screen.getByLabelText(/email/i));
    await user.type(screen.getByLabelText(/email/i), 'master@eventbook.local');
    await user.click(screen.getByRole('button', { name: /sign in to admin portal/i }));

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenLastCalledWith('/auth/admin/login', {
        email: 'master@eventbook.local',
        password: 'Password123!',
      });
    });

    expect(await screen.findByRole('heading', { name: /admin dashboard/i })).toBeInTheDocument();
  });

  it('submits admin access request at /admin/register without auto-logging in', async () => {
    const user = userEvent.setup();
    apiClient.post.mockResolvedValueOnce({
      data: {
        message: 'Admin access request submitted. Pending Master Admin approval.',
        user: {
          id: 'adm-pending',
          name: 'Jane Admin',
          email: 'jane.admin@example.com',
          role: 'ADMIN',
          adminStatus: 'PENDING',
        },
      },
    });

    const { queryClient } = renderAt(['/admin/register'], null);

    expect(screen.getByRole('heading', { name: /request admin access/i })).toBeInTheDocument();
    await user.type(screen.getByLabelText(/full name/i), 'Jane Admin');
    await user.type(screen.getByLabelText(/^email/i), 'jane.admin@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'Password123!');
    await user.type(screen.getByLabelText(/confirm password/i), 'Password123!');
    await user.click(screen.getByRole('button', { name: /submit admin request/i }));

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith('/auth/admin/register', {
        name: 'Jane Admin',
        email: 'jane.admin@example.com',
        password: 'Password123!',
      });
    });

    expect(await screen.findByRole('status')).toHaveTextContent(/pending master admin approval/i);
    expect(queryClient.getQueryData(queryKeys.auth.me)).toBeNull();
  });

  it('redirects unauthenticated /admin visitors to /admin/login and blocks CUSTOMER on /organiser', async () => {
    apiClient.get.mockRejectedValueOnce({ response: { status: 401 } });

    const unauthAdmin = renderAt(['/admin'], undefined);
    expect(await screen.findByRole('heading', { name: /admin portal sign in/i })).toBeInTheDocument();
    unauthAdmin.unmount();

    const custOrganiser = renderAt(['/organiser'], {
      id: 'cust-1',
      name: 'Alice',
      email: 'alice@example.com',
      role: 'CUSTOMER',
    });
    expect(screen.getByRole('heading', { name: /access denied/i })).toBeInTheDocument();
    custOrganiser.unmount();
  });
});
