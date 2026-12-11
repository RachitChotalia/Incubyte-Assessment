import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import App from '../../src/App.jsx';

describe('Frontend SPA shell (Chapter 1 setup)', () => {
  it('renders the application heading without crashing', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: /event ticket booking/i })).toBeInTheDocument();
  });
});
