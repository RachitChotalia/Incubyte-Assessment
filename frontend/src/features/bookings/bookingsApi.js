import { apiClient } from '../../lib/apiClient.js';

/**
 * Book tickets for an upcoming event, attaching an Idempotency-Key when supplied.
 */
export async function bookEventTickets({ eventId, tickets, idempotencyKey }) {
  const config = idempotencyKey
    ? { headers: { 'Idempotency-Key': idempotencyKey } }
    : undefined;

  const response = await apiClient.post(`/events/${eventId}/book`, { tickets }, config);
  return response?.data?.booking;
}

/**
 * Fetch the logged-in user's booking history ordered newest first.
 */
export async function fetchMyBookings() {
  const response = await apiClient.get('/bookings/me');
  return response?.data?.bookings ?? [];
}

/**
 * Cancel one of the logged-in user's confirmed upcoming bookings.
 */
export async function cancelBookingById(bookingId) {
  const response = await apiClient.post(`/bookings/${bookingId}/cancel`);
  return response?.data?.booking;
}
