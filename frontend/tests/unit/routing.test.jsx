import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../../src/App.jsx';
import { apiClient } from '../../src/lib/apiClient.js';
import { createAppQueryClient, queryKeys } from '../../src/lib/queryClient.js';

function renderWithRouter(initialEntries = ['/'], preloadedUser = null) {
  const queryClient = createAppQueryClient({ disableRetry: true });
  queryClient.setQueryData(queryKeys.auth.me, preloadedUser);
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={initialEntries}>
        <AppRoutes />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('SPA Routing & Layout Shell (Chapter 9 + Chapter 10)', () => {
  beforeEach(() => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ data: { events: [] } });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });
  it('renders guest navigation shell and navigates client-side across public and auth routes', async () => {
    const user = userEvent.setup();
    renderWithRouter(['/'], null);

    expect(screen.getByRole('heading', { name: /event ticket booking/i })).toBeInTheDocument();
    const nav = screen.getByRole('navigation', { name: /main navigation/i });
    expect(within(nav).getByRole('link', { name: /events/i })).toBeInTheDocument();
    expect(within(nav).queryByRole('link', { name: /my bookings/i })).not.toBeInTheDocument();
    expect(within(nav).queryByRole('link', { name: /admin/i })).not.toBeInTheDocument();

    await user.click(within(nav).getByRole('link', { name: /sign in/i }));
    expect(screen.getByRole('heading', { name: /sign in/i })).toBeInTheDocument();

    await user.click(within(nav).getByRole('link', { name: /create account/i }));
    expect(screen.getByRole('heading', { name: /create account/i })).toBeInTheDocument();

    await user.click(within(nav).getByRole('link', { name: /^events$/i }));
    expect(screen.getByRole('heading', { name: /event ticket booking/i })).toBeInTheDocument();
  });

  it('navigates across authenticated customer and admin routes without full page reload', async () => {
    const user = userEvent.setup();
    renderWithRouter(['/'], {
      id: 'admin-1',
      name: 'Admin User',
      email: 'admin@example.com',
      role: 'ADMIN',
    });

    const nav = screen.getByRole('navigation', { name: /main navigation/i });
    await user.click(within(nav).getByRole('link', { name: /my bookings/i }));
    expect(screen.getByRole('heading', { name: /my bookings/i })).toBeInTheDocument();

    await user.click(within(nav).getByRole('link', { name: /admin/i }));
    expect(screen.getByRole('heading', { name: /admin dashboard/i })).toBeInTheDocument();
  });

  it('renders a 404 page with a link back to events for unknown routes', () => {
    renderWithRouter(['/unknown-page'], null);

    expect(screen.getByRole('heading', { name: /page not found/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /back to events/i })).toHaveAttribute('href', '/');
  });

  it('toggles a responsive mobile navigation drawer and closes it after navigation', async () => {
    const user = userEvent.setup();
    renderWithRouter(['/'], {
      id: 'cust-1',
      name: 'Alice Customer',
      email: 'alice@example.com',
      role: 'CUSTOMER',
    });

    const toggleButton = screen.getByRole('button', { name: /toggle navigation menu/i });
    expect(toggleButton).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('region', { name: /mobile navigation/i })).not.toBeInTheDocument();

    await user.click(toggleButton);
    expect(toggleButton).toHaveAttribute('aria-expanded', 'true');

    const mobileRegion = screen.getByRole('region', { name: /mobile navigation/i });
    expect(within(mobileRegion).getByText('Alice Customer')).toBeInTheDocument();

    await user.click(within(mobileRegion).getByRole('link', { name: /my bookings/i }));
    expect(screen.getByRole('heading', { name: /my bookings/i })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: /mobile navigation/i })).not.toBeInTheDocument();
    expect(toggleButton).toHaveAttribute('aria-expanded', 'false');
  });
});
