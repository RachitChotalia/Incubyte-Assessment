import { apiClient } from '../../lib/apiClient.js';
import { serializeEventFiltersToParams } from './filterUtils.js';

/**
 * Fetch upcoming events (or include past events for admin dashboard views).
 */
export async function fetchUpcomingEvents({ includePast = false } = {}) {
  const response = includePast
    ? await apiClient.get('/events', { params: { includePast: 'true' } })
    : await apiClient.get('/events');

  return response?.data?.events ?? [];
}

/**
 * Search and filter upcoming events using supported backend query params.
 */
export async function searchUpcomingEvents(filters = {}) {
  const params = serializeEventFiltersToParams(filters);
  const response = await apiClient.get('/events/search', { params });
  return response?.data?.events ?? [];
}

/**
 * Fetch a single active event by UUID.
 */
export async function fetchEventById(id) {
  const response = await apiClient.get(`/events/${id}`);
  return response?.data?.event;
}
