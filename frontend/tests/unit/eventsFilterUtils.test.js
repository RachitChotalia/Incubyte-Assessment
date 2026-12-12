import { describe, expect, it } from 'vitest';
import {
  areEventFiltersActive,
  formatTicketPrice,
  hasEventStarted,
  parseEventFiltersFromSearchParams,
  parsePriceToCents,
  serializeEventFiltersToParams,
  validateEventFilters,
} from '../../src/features/events/filterUtils.js';

describe('Event Discovery & Filter Utilities (Chapter 11)', () => {
  it('parses and formats decimal ticket prices cleanly using integer cents', () => {
    expect(parsePriceToCents('45.50')).toBe(4550);
    expect(parsePriceToCents('199.99')).toBe(19999);
    expect(parsePriceToCents('0')).toBe(0);
    expect(parsePriceToCents('12.345')).toBeNull();
    expect(parsePriceToCents('-5')).toBeNull();

    expect(formatTicketPrice('45.50')).toBe('₹45.50');
    expect(formatTicketPrice('199.99')).toBe('₹199.99');
    expect(formatTicketPrice('1200.5')).toBe('₹1,200.50');
    expect(formatTicketPrice('150000')).toBe('₹1,50,000.00');
  });

  it('validates date ranges and price ranges without floating-point drift', () => {
    expect(
      validateEventFilters({
        startDate: '2027-06-10',
        endDate: '2027-06-01',
      }),
    ).toMatchObject({
      dateRange: expect.stringMatching(/before or equal/i),
    });

    expect(
      validateEventFilters({
        minPrice: 'abc',
      }),
    ).toMatchObject({
      minPrice: expect.stringMatching(/valid price/i),
    });

    expect(
      validateEventFilters({
        maxPrice: 'invalid',
      }),
    ).toMatchObject({
      maxPrice: expect.stringMatching(/valid price/i),
    });

    expect(
      validateEventFilters({
        minPrice: '100.01',
        maxPrice: '100.00',
      }),
    ).toMatchObject({
      priceRange: expect.stringMatching(/less than or equal/i),
    });

    expect(
      validateEventFilters({
        q: 'Jazz',
        startDate: '2027-05-01',
        endDate: '2027-05-31',
        minPrice: '20.00',
        maxPrice: '99.99',
      }),
    ).toEqual({});
  });

  it('parses URLSearchParams and serializes non-empty event filters cleanly', () => {
    const searchParams = new URLSearchParams(
      'q=Jazz&category=concert&minPrice=25.00&empty=',
    );

    const parsed = parseEventFiltersFromSearchParams(searchParams);
    expect(parsed).toEqual({
      q: 'Jazz',
      name: '',
      venue: '',
      category: 'concert',
      startDate: '',
      endDate: '',
      minPrice: '25.00',
      maxPrice: '',
    });
    expect(areEventFiltersActive(parsed)).toBe(true);
    expect(areEventFiltersActive(parseEventFiltersFromSearchParams(new URLSearchParams()))).toBe(
      false,
    );

    const cleanParams = serializeEventFiltersToParams({
      q: '  Jazz  ',
      venue: '',
      category: 'concert',
      minPrice: '25.00',
    });
    expect(cleanParams).toEqual({
      q: 'Jazz',
      category: 'concert',
      minPrice: '25.00',
    });
  });

  it('detects whether an event start timestamp has already passed', () => {
    const now = new Date('2026-12-12T12:00:00.000Z');
    expect(hasEventStarted('2026-12-12T11:59:59.000Z', now)).toBe(true);
    expect(hasEventStarted('2026-12-12T12:00:00.000Z', now)).toBe(true);
    expect(hasEventStarted('2026-12-12T12:00:01.000Z', now)).toBe(false);
  });
});
