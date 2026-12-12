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
 * Fetch pending organiser-submitted events awaiting Admin approval.
 */
export async function fetchPendingEvents() {
  const response = await apiClient.get('/events/pending');
  return response?.data?.events ?? [];
}

/**
 * Fetch events submitted by the signed-in organiser.
 */
export async function fetchMyOrganiserEvents() {
  const response = await apiClient.get('/events/mine');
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

/**
 * Create an event (published immediately for Admin, PENDING for Organiser).
 */
export async function createEvent(payload) {
  const response = await apiClient.post('/events', payload);
  return response?.data?.event;
}

/**
 * Update an existing active event (Admin / Master Admin only).
 */
export async function updateEvent({ id, data }) {
  const response = await apiClient.put(`/events/${id}`, data);
  return response?.data?.event;
}

/**
 * Soft-delete an active event while preserving booking history (Admin only).
 */
export async function deleteEvent(id) {
  const response = await apiClient.delete(`/events/${id}`);
  return response?.data;
}

/**
 * Atomically add seats to an active event (Admin only).
 */
export async function addEventSeats({ id, seats }) {
  const response = await apiClient.post(`/events/${id}/add-seats`, { seats });
  return response?.data?.event;
}

/**
 * Approve a pending organiser event so it becomes visible and bookable.
 */
export async function approveEvent(id) {
  const response = await apiClient.post(`/events/${id}/approve`);
  return response?.data?.event;
}

/**
 * Reject a pending organiser event.
 */
export async function rejectEvent(id) {
  const response = await apiClient.post(`/events/${id}/reject`);
  return response?.data?.event;
}
