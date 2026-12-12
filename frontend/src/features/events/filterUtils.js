export const EVENT_FILTER_KEYS = [
  'q',
  'name',
  'venue',
  'category',
  'startDate',
  'endDate',
  'minPrice',
  'maxPrice',
];

export const EVENT_CATEGORIES = ['concert', 'conference', 'sports', 'theatre'];

/**
 * Parse a decimal currency string (up to 2 decimal places) into exact integer cents.
 * Returns null for invalid or negative inputs to avoid floating-point drift.
 */
export function parsePriceToCents(value) {
  if (value === null || value === undefined) return null;
  const normalized = String(value).trim();
  const match = normalized.match(/^(\d+)(?:\.(\d{1,2}))?$/);
  if (!match) return null;

  const whole = Number(match[1]);
  const fractional = Number((match[2] || '').padEnd(2, '0'));
  if (!Number.isSafeInteger(whole)) return null;

  return whole * 100 + fractional;
}

/**
 * Format exact integer paise/cents into INR notation (e.g. 4550 -> "₹45.50") without floats.
 */
export function formatPriceFromCents(cents) {
  const safeCents = Number.isFinite(cents) ? Math.trunc(cents) : 0;
  const rupees = Math.floor(safeCents / 100).toLocaleString('en-IN');
  const remainder = String(safeCents % 100).padStart(2, '0');
  return `₹${rupees}.${remainder}`;
}

/**
 * Format a numeric string price from the API (e.g. "45.50") as INR without floats.
 */
export function formatTicketPrice(ticketPrice) {
  const cents = parsePriceToCents(ticketPrice);
  if (cents === null) return `₹${ticketPrice}`;
  return formatPriceFromCents(cents);
}

/**
 * Check whether an event's start time has already passed or equals the reference time.
 */
export function hasEventStarted(dateTime, now = new Date()) {
  const parsed = new Date(dateTime).getTime();
  if (Number.isNaN(parsed)) return false;
  return parsed <= now.getTime();
}

/**
 * Format an ISO timestamp for readable event cards.
 */
export function formatEventDateTime(dateTime) {
  const date = new Date(dateTime);
  if (Number.isNaN(date.getTime())) return String(dateTime || '');

  return new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

/**
 * Format category slugs cleanly for badges and dropdown labels.
 */
export function formatCategoryLabel(category) {
  const trimmed = String(category || '').trim();
  if (!trimmed) return 'General';
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1).toLowerCase();
}

/**
 * Extract known filter parameters from URLSearchParams into predictable controlled defaults.
 */
export function parseEventFiltersFromSearchParams(searchParams) {
  const parsed = {};
  for (const key of EVENT_FILTER_KEYS) {
    parsed[key] = searchParams?.get(key)?.trim() ?? '';
  }
  return parsed;
}

/**
 * Strip blank/empty filter fields while preserving canonical parameter ordering.
 */
export function serializeEventFiltersToParams(filters = {}) {
  const params = {};
  for (const key of EVENT_FILTER_KEYS) {
    const raw = filters[key];
    const trimmed = typeof raw === 'string' ? raw.trim() : '';
    if (trimmed) {
      params[key] = trimmed;
    }
  }
  return params;
}

/**
 * Return true when any discovery filter or search term is active.
 */
export function areEventFiltersActive(filters = {}) {
  return Object.keys(serializeEventFiltersToParams(filters)).length > 0;
}

/**
 * Validate date range and decimal price bounds prior to submitting search requests.
 */
export function validateEventFilters(filters = {}) {
  const errors = {};
  const minStr = String(filters.minPrice || '').trim();
  const maxStr = String(filters.maxPrice || '').trim();
  const startStr = String(filters.startDate || '').trim();
  const endStr = String(filters.endDate || '').trim();

  let minCents = null;
  let maxCents = null;

  if (minStr) {
    minCents = parsePriceToCents(minStr);
    if (minCents === null) {
      errors.minPrice = 'Minimum price must be a valid price (e.g. 25.00).';
    }
  }

  if (maxStr) {
    maxCents = parsePriceToCents(maxStr);
    if (maxCents === null) {
      errors.maxPrice = 'Maximum price must be a valid price (e.g. 100.00).';
    }
  }

  if (minCents !== null && maxCents !== null && minCents > maxCents) {
    errors.priceRange = 'Minimum price must be less than or equal to maximum price.';
  }

  if (startStr && endStr && startStr > endStr) {
    errors.dateRange = 'Start date must be before or equal to end date.';
  }

  return errors;
}

/**
 * Return user-friendly chip descriptors for active URL search parameters.
 */
export function getActiveFilterEntries(filters = {}) {
  const clean = serializeEventFiltersToParams(filters);
  const labels = {
    q: 'Search',
    name: 'Name',
    venue: 'Venue',
    category: 'Category',
    startDate: 'From',
    endDate: 'Until',
    minPrice: 'Min Price',
    maxPrice: 'Max Price',
  };

  const ariaTargets = {
    q: 'keyword term',
    name: 'title term',
    venue: 'location bound',
    category: 'stage discipline',
    startDate: 'earliest date bound',
    endDate: 'latest date bound',
    minPrice: 'lower price bound',
    maxPrice: 'upper price bound',
  };

  return Object.entries(clean).map(([key, value]) => {
    let display = value;
    if (key === 'category') {
      display = formatCategoryLabel(value);
    } else if (key === 'minPrice' || key === 'maxPrice') {
      display = formatTicketPrice(value);
    }
    return {
      key,
      label: labels[key] || key,
      ariaTarget: ariaTargets[key] || key,
      display,
    };
  });
}

/**
 * Sort events client-side cleanly using exact integer cents for pricing modes.
 */
export function sortEventsList(events = [], sortBy = 'date-asc') {
  const copy = [...events];
  if (sortBy === 'price-asc') {
    return copy.sort((a, b) => (parsePriceToCents(a.ticketPrice) ?? 0) - (parsePriceToCents(b.ticketPrice) ?? 0));
  }
  if (sortBy === 'price-desc') {
    return copy.sort((a, b) => (parsePriceToCents(b.ticketPrice) ?? 0) - (parsePriceToCents(a.ticketPrice) ?? 0));
  }
  if (sortBy === 'seats-desc') {
    return copy.sort((a, b) => (Number(b.seatsAvailable) || 0) - (Number(a.seatsAvailable) || 0));
  }
  return copy.sort((a, b) => new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime());
}
