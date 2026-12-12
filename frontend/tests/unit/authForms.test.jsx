import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '../../src/lib/apiClient.js';
import { createAppQueryClient, queryKeys } from '../../src/lib/queryClient.js';
import LoginPage from '../../src/pages/LoginPage.jsx';
import RegisterPage from '../../src/pages/RegisterPage.jsx';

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

function renderAuthRoute(initialEntry) {
  const queryClient = createAppQueryClient({ disableRetry: true });
  queryClient.setQueryData(queryKeys.auth.me, null);

  return {
    queryClient,
    ...render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={[initialEntry]}>
          <Routes>
            <Route path="/" element={<h1>Home Events</h1>} />
            <Route path="/my-bookings" element={<h1>Protected Bookings</h1>} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    ),
  };
}

describe('Authentication Forms (Chapter 10)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('validates LoginPage fields client-side before calling /auth/login', async () => {
    const user = userEvent.setup();
    renderAuthRoute('/login');

    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(screen.getByText(/valid email/i)).toBeInTheDocument();
    expect(screen.getByText(/password is required/i)).toBeInTheDocument();
    expect(apiClient.post).not.toHaveBeenCalled();
  });

  it('logs in user, caches session, and redirects to intended state.from destination', async () => {
    const user = userEvent.setup();
    apiClient.post.mockResolvedValueOnce({
      data: {
        user: { id: 'u1', name: 'Alice', email: 'alice@example.com', role: 'CUSTOMER' },
        csrfToken: 'csrf-123',
      },
    });

    const { queryClient } = renderAuthRoute({
      pathname: '/login',
      state: { from: { pathname: '/my-bookings' } },
    });

    await user.type(screen.getByLabelText(/email/i), 'alice@example.com');
    await user.type(screen.getByLabelText(/password/i), 'Password123!');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /protected bookings/i })).toBeInTheDocument();
    });

    expect(apiClient.post).toHaveBeenCalledWith('/auth/login', {
      email: 'alice@example.com',
      password: 'Password123!',
    });
    expect(queryClient.getQueryData(queryKeys.auth.me)).toMatchObject({
      email: 'alice@example.com',
    });
  });

  it('displays server authentication error on failed login', async () => {
    const user = userEvent.setup();
    apiClient.post.mockRejectedValueOnce({
      response: {
        status: 401,
        data: { error: { code: 'UNAUTHORIZED', message: 'Invalid email or password' } },
      },
    });

    renderAuthRoute('/login');

    await user.type(screen.getByLabelText(/email/i), 'alice@example.com');
    await user.type(screen.getByLabelText(/password/i), 'WrongPassword!');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
  });

  it('validates RegisterPage inputs including password confirmation and length', async () => {
    const user = userEvent.setup();
    renderAuthRoute('/register');

    await user.type(screen.getByLabelText(/full name/i), 'A');
    await user.type(screen.getByLabelText(/^email/i), 'bad-email');
    await user.type(screen.getByLabelText(/^password$/i), 'short');
    await user.type(screen.getByLabelText(/confirm password/i), 'different');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(screen.getByText(/name must be at least 2 characters/i)).toBeInTheDocument();
    expect(screen.getByText(/valid email/i)).toBeInTheDocument();
    expect(screen.getByText(/at least 8 characters/i)).toBeInTheDocument();
    expect(screen.getByText(/passwords do not match/i)).toBeInTheDocument();
    expect(apiClient.post).not.toHaveBeenCalled();
  });

  it('registers a customer, sends only allowed fields, handles conflict errors, and redirects home on success', async () => {
    const user = userEvent.setup();
    apiClient.post
      .mockRejectedValueOnce({
        response: {
          status: 409,
          data: { error: { code: 'CONFLICT', message: 'Email is already registered' } },
        },
      })
      .mockResolvedValueOnce({
        data: {
          user: { id: 'u2', name: 'Bob Builder', email: 'bob@example.com', role: 'CUSTOMER' },
          csrfToken: 'csrf-new',
        },
      });

    renderAuthRoute('/register');

    await user.type(screen.getByLabelText(/full name/i), 'Bob Builder');
    await user.type(screen.getByLabelText(/^email/i), 'bob@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'Password123!');
    await user.type(screen.getByLabelText(/confirm password/i), 'Password123!');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Email is already registered');

    await user.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /home events/i })).toBeInTheDocument();
    });
    expect(apiClient.post).toHaveBeenLastCalledWith('/auth/register', {
      name: 'Bob Builder',
      email: 'bob@example.com',
      password: 'Password123!',
    });
  });
});
