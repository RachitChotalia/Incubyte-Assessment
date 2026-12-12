import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../../src/App.jsx';
import { apiClient } from '../../src/lib/apiClient.js';

describe('Frontend SPA shell (Chapter 1 setup)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders the application heading without crashing', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValueOnce({ data: { user: null } });
    render(<App />);
    expect(screen.getByRole('heading', { name: /event ticket booking/i })).toBeInTheDocument();
    await waitFor(() => {
      expect(apiClient.get).toHaveBeenCalledWith('/auth/me');
    });
  });
});
