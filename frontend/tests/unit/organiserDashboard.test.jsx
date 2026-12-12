import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '../../src/lib/apiClient.js';
import { createAppQueryClient, queryKeys } from '../../src/lib/queryClient.js';
import OrganiserPage from '../../src/pages/OrganiserPage.jsx';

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

const SAMPLE_ORGANISER = {
  id: 'org-1',
  name: 'Olivia Organiser',
  email: 'olivia@example.com',
  role: 'ORGANISER',
};

const MY_SUBMISSIONS = [
  {
    id: 'evt-org-1',
    eventCode: 'ORG-01',
    name: 'Acoustic Evening',
    venue: 'Rooftop Lounge',
    category: 'concert',
    dateTime: '2028-08-12T19:00:00.000Z',
    ticketPrice: '35.00',
    seatsAvailable: 75,
    approvalStatus: 'PENDING',
  },
  {
    id: 'evt-org-2',
    eventCode: 'ORG-02',
    name: 'Approved Design Meetup',
    venue: 'Studio 4',
    category: 'conference',
    dateTime: '2028-09-01T10:00:00.000Z',
    ticketPrice: '20.00',
    seatsAvailable: 50,
    approvalStatus: 'APPROVED',
  },
];

function renderOrganiserPage() {
  const queryClient = createAppQueryClient({ disableRetry: true });
  queryClient.setQueryData(queryKeys.auth.me, SAMPLE_ORGANISER);

  return {
    queryClient,
    ...render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/organiser']}>
          <Routes>
            <Route path="/organiser" element={<OrganiserPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    ),
  };
}

describe('Organiser Portal & Event Submission UI (Chapter 13)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('lists organiser event submissions with approval statuses and submits new events as PENDING', async () => {
    const user = userEvent.setup();
    apiClient.get.mockResolvedValueOnce({ data: { events: MY_SUBMISSIONS } });
    apiClient.post.mockResolvedValueOnce({
      data: {
        event: {
          id: 'evt-org-3',
          eventCode: 'ORG-03',
          name: 'Indie Film Screening',
          venue: 'Cinema House',
          category: 'theatre',
          dateTime: '2028-10-05T19:30:00.000Z',
          ticketPrice: '18.00',
          seatsAvailable: 90,
          approvalStatus: 'PENDING',
        },
      },
    });

    renderOrganiserPage();

    expect(await screen.findByText('Acoustic Evening')).toBeInTheDocument();
    expect(screen.getByText('PENDING')).toBeInTheDocument();
    expect(screen.getByText('APPROVED')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /submit event for approval/i }));
    const dialog = screen.getByRole('dialog');
    await user.type(within(dialog).getByLabelText(/event code/i), 'ORG-03');
    await user.type(within(dialog).getByLabelText(/event name/i), 'Indie Film Screening');
    await user.type(within(dialog).getByLabelText(/venue/i), 'Cinema House');
    await user.selectOptions(within(dialog).getByLabelText(/category/i), 'theatre');
    await user.type(within(dialog).getByLabelText(/date & time/i), '2028-10-05T19:30');
    await user.type(within(dialog).getByLabelText(/ticket price/i), '18.00');
    await user.type(within(dialog).getByLabelText(/seats available/i), '90');
    await user.click(within(dialog).getByRole('button', { name: /submit for approval/i }));

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith(
        '/events',
        expect.objectContaining({
          eventCode: 'ORG-03',
          name: 'Indie Film Screening',
          ticketPrice: '18.00',
          seatsAvailable: 90,
        }),
      );
    });

    expect(await screen.findByRole('status')).toHaveTextContent(/pending admin approval/i);
  });
});
