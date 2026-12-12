import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '../../src/lib/apiClient.js';
import { createAppQueryClient, queryKeys } from '../../src/lib/queryClient.js';
import AdminPage from '../../src/pages/AdminPage.jsx';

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

const REGULAR_ADMIN = {
  id: 'admin-1',
  name: 'Regular Admin',
  email: 'admin@example.com',
  role: 'ADMIN',
  adminStatus: 'APPROVED',
};

const MASTER_ADMIN = {
  id: 'master-1',
  name: 'Master Admin',
  email: 'master@eventbook.local',
  role: 'MASTER_ADMIN',
  adminStatus: 'APPROVED',
};

const PUBLISHED_EVENTS = [
  {
    id: 'evt-pub-1',
    eventCode: 'CONF-01',
    name: 'Global Dev Summit',
    venue: 'Grand Convention Center',
    category: 'conference',
    dateTime: '2028-06-15T10:00:00.000Z',
    ticketPrice: '149.99',
    seatsAvailable: 100,
    approvalStatus: 'APPROVED',
  },
];

const PENDING_EVENTS = [
  {
    id: 'evt-pend-1',
    eventCode: 'ORG-01',
    name: 'Organiser Indie Night',
    venue: 'Studio Hall',
    category: 'concert',
    dateTime: '2028-07-20T19:00:00.000Z',
    ticketPrice: '40.00',
    seatsAvailable: 80,
    approvalStatus: 'PENDING',
    organiser: {
      id: 'org-1',
      name: 'Olivia Organiser',
      email: 'olivia@example.com',
    },
  },
];

const ADMIN_ACCOUNTS = [
  {
    id: 'adm-pend-1',
    name: 'Jane Pending',
    email: 'jane.pending@example.com',
    role: 'ADMIN',
    adminStatus: 'PENDING',
    createdAt: '2026-12-12T10:00:00.000Z',
  },
  {
    id: 'admin-1',
    name: 'Regular Admin',
    email: 'admin@example.com',
    role: 'ADMIN',
    adminStatus: 'APPROVED',
    createdAt: '2026-12-10T10:00:00.000Z',
  },
];

function renderAdminDashboard(user = REGULAR_ADMIN) {
  const queryClient = createAppQueryClient({ disableRetry: true });
  queryClient.setQueryData(queryKeys.auth.me, user);

  return {
    queryClient,
    ...render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/admin']}>
          <Routes>
            <Route path="/admin" element={<AdminPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    ),
  };
}

describe('Admin Dashboard & Master Admin Approvals UI (Chapter 13)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('lets regular ADMIN create, edit, add seats, and soft-delete events while hiding Master Admin panel', async () => {
    const user = userEvent.setup();
    apiClient.get.mockImplementation((url) => {
      if (url === '/events') return Promise.resolve({ data: { events: PUBLISHED_EVENTS } });
      if (url === '/events/pending') return Promise.resolve({ data: { events: PENDING_EVENTS } });
      return Promise.resolve({ data: {} });
    });
    apiClient.post.mockResolvedValue({ data: { event: PUBLISHED_EVENTS[0] } });
    apiClient.put.mockResolvedValue({ data: { event: PUBLISHED_EVENTS[0] } });
    apiClient.delete.mockResolvedValue({ data: { message: 'Event deleted successfully' } });

    renderAdminDashboard(REGULAR_ADMIN);

    expect(await screen.findByText('Global Dev Summit')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /admin approvals/i })).not.toBeInTheDocument();

    // Create new event
    await user.click(screen.getByRole('button', { name: /create event/i }));
    const createDialog = screen.getByRole('dialog');
    await user.type(within(createDialog).getByLabelText(/event code/i), 'NEW-01');
    await user.type(within(createDialog).getByLabelText(/event name/i), 'Spring Jazz');
    await user.type(within(createDialog).getByLabelText(/venue/i), 'Music Hall');
    await user.selectOptions(within(createDialog).getByLabelText(/category/i), 'concert');
    await user.type(within(createDialog).getByLabelText(/date & time/i), '2028-09-10T18:30');
    await user.type(within(createDialog).getByLabelText(/ticket price/i), '55.50');
    await user.type(within(createDialog).getByLabelText(/seats available/i), '200');
    await user.click(within(createDialog).getByRole('button', { name: /save event/i }));

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith(
        '/events',
        expect.objectContaining({
          eventCode: 'NEW-01',
          name: 'Spring Jazz',
          venue: 'Music Hall',
          category: 'concert',
          ticketPrice: '55.50',
          seatsAvailable: 200,
        }),
      );
    });

    // Add seats to existing event
    await user.click(screen.getByRole('button', { name: /add seats/i }));
    const seatsDialog = screen.getByRole('dialog');
    await user.clear(within(seatsDialog).getByLabelText(/additional seats/i));
    await user.type(within(seatsDialog).getByLabelText(/additional seats/i), '50');
    await user.click(within(seatsDialog).getByRole('button', { name: /confirm add seats/i }));

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith('/events/evt-pub-1/add-seats', { seats: 50 });
    });

    // Edit existing event
    await user.click(screen.getByRole('button', { name: /^edit$/i }));
    const editDialog = screen.getByRole('dialog');
    const nameInput = within(editDialog).getByLabelText(/event name/i);
    await user.clear(nameInput);
    await user.type(nameInput, 'Global Dev Summit v2');
    await user.click(within(editDialog).getByRole('button', { name: /save changes/i }));

    await waitFor(() => {
      expect(apiClient.put).toHaveBeenCalledWith(
        '/events/evt-pub-1',
        expect.objectContaining({ name: 'Global Dev Summit v2' }),
      );
    });

    // Soft delete existing event
    await user.click(screen.getByRole('button', { name: /^delete$/i }));
    const deleteDialog = screen.getByRole('dialog');
    expect(within(deleteDialog).getByText(/booking history will be preserved/i)).toBeInTheDocument();
    await user.click(within(deleteDialog).getByRole('button', { name: /confirm delete/i }));

    await waitFor(() => {
      expect(apiClient.delete).toHaveBeenCalledWith('/events/evt-pub-1');
    });
  });

  it('allows ADMIN to approve or reject pending organiser events', async () => {
    const user = userEvent.setup();
    apiClient.get.mockImplementation((url) => {
      if (url === '/events') return Promise.resolve({ data: { events: PUBLISHED_EVENTS } });
      if (url === '/events/pending') return Promise.resolve({ data: { events: PENDING_EVENTS } });
      return Promise.resolve({ data: {} });
    });
    apiClient.post.mockResolvedValue({
      data: { event: { ...PENDING_EVENTS[0], approvalStatus: 'APPROVED' } },
    });

    renderAdminDashboard(REGULAR_ADMIN);

    await user.click(await screen.findByRole('button', { name: /event approvals/i }));
    expect(await screen.findByText('Organiser Indie Night')).toBeInTheDocument();
    expect(screen.getByText(/olivia@example.com/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^approve$/i }));
    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith('/events/evt-pend-1/approve');
    });
  });

  it('exposes Admin Approvals tab exclusively to MASTER_ADMIN to approve and revoke admins', async () => {
    const user = userEvent.setup();
    apiClient.get.mockImplementation((url) => {
      if (url === '/events') return Promise.resolve({ data: { events: PUBLISHED_EVENTS } });
      if (url === '/events/pending') return Promise.resolve({ data: { events: [] } });
      if (url === '/admin/admins') return Promise.resolve({ data: { admins: ADMIN_ACCOUNTS } });
      return Promise.resolve({ data: {} });
    });
    apiClient.post.mockResolvedValue({
      data: { user: { ...ADMIN_ACCOUNTS[0], adminStatus: 'APPROVED' } },
    });

    renderAdminDashboard(MASTER_ADMIN);

    await user.click(await screen.findByRole('button', { name: /admin approvals/i }));
    expect(await screen.findByText('Jane Pending')).toBeInTheDocument();
    expect(screen.getByText('Regular Admin')).toBeInTheDocument();

    const pendingRow = screen.getByRole('article', { name: /jane pending/i });
    await user.click(within(pendingRow).getByRole('button', { name: /approve/i }));

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith('/admin/admins/adm-pend-1/approve');
    });

    const approvedRow = screen.getByRole('article', { name: /regular admin/i });
    await user.click(within(approvedRow).getByRole('button', { name: /reject/i }));

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith('/admin/admins/admin-1/reject');
    });
  });

  it('filters managed events via quick search & availability controls and supports one-click seat increment presets', async () => {
    const user = userEvent.setup();
    const secondEvent = {
      id: 'evt-pub-2',
      eventCode: 'JAZZ-02',
      name: 'Sold Out Jazz Ensemble',
      venue: 'Small Velvet Room',
      category: 'concert',
      dateTime: '2028-08-18T20:00:00.000Z',
      ticketPrice: '65.00',
      seatsAvailable: 0,
      approvalStatus: 'APPROVED',
    };

    apiClient.get.mockImplementation((url) => {
      if (url === '/events') {
        return Promise.resolve({ data: { events: [...PUBLISHED_EVENTS, secondEvent] } });
      }
      if (url === '/events/pending') return Promise.resolve({ data: { events: [] } });
      return Promise.resolve({ data: {} });
    });
    apiClient.post.mockResolvedValueOnce({
      data: { event: { ...secondEvent, seatsAvailable: 25 } },
    });

    renderAdminDashboard(REGULAR_ADMIN);

    expect(await screen.findByText('Global Dev Summit')).toBeInTheDocument();
    expect(screen.getByText('Sold Out Jazz Ensemble')).toBeInTheDocument();

    const filterInput = screen.getByRole('searchbox', { name: /filter managed events/i });
    await user.type(filterInput, 'Jazz');
    expect(screen.getByText('Sold Out Jazz Ensemble')).toBeInTheDocument();
    expect(screen.queryByText('Global Dev Summit')).not.toBeInTheDocument();

    await user.clear(filterInput);
    expect(screen.getByText('Global Dev Summit')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^sold out \(1\)$/i }));
    expect(screen.getByText('Sold Out Jazz Ensemble')).toBeInTheDocument();
    expect(screen.queryByText('Global Dev Summit')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /add seats/i }));
    const seatsDialog = screen.getByRole('dialog');
    await user.click(within(seatsDialog).getByRole('button', { name: '+25' }));
    await user.click(within(seatsDialog).getByRole('button', { name: /confirm add seats/i }));

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith('/events/evt-pub-2/add-seats', { seats: 25 });
    });
    expect(await screen.findByRole('status')).toHaveTextContent(/updated seats/i);
  });
});
