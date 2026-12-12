import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AppRoutes } from '../../src/App.jsx';
import { createAppQueryClient } from '../../src/lib/queryClient.js';

function renderWithRouter(initialEntries = ['/']) {
  const queryClient = createAppQueryClient({ disableRetry: true });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={initialEntries}>
        <AppRoutes />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('SPA Routing & Layout Shell (Chapter 9)', () => {
  it('renders the navigation shell and navigates client-side across core routes without reload', async () => {
    const user = userEvent.setup();
    renderWithRouter(['/']);

    expect(screen.getByRole('heading', { name: /event ticket booking/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /events/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /my bookings/i })).toBeInTheDocument();

    const nav = screen.getByRole('navigation', { name: /main navigation/i });
    await user.click(within(nav).getByRole('link', { name: /my bookings/i }));
    expect(screen.getByRole('heading', { name: /my bookings/i })).toBeInTheDocument();

    await user.click(within(nav).getByRole('link', { name: /admin/i }));
    expect(screen.getByRole('heading', { name: /admin dashboard/i })).toBeInTheDocument();

    await user.click(within(nav).getByRole('link', { name: /sign in/i }));
    expect(screen.getByRole('heading', { name: /sign in/i })).toBeInTheDocument();

    await user.click(within(nav).getByRole('link', { name: /create account/i }));
    expect(screen.getByRole('heading', { name: /create account/i })).toBeInTheDocument();
  });

  it('renders a 404 page with a link back to events for unknown routes', () => {
    renderWithRouter(['/unknown-page']);

    expect(screen.getByRole('heading', { name: /page not found/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /back to events/i })).toHaveAttribute('href', '/');
  });
});
