import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '../../lib/queryClient.js';
import { bookEventTickets, cancelBookingById, fetchMyBookings } from './bookingsApi.js';

/**
 * Query the signed-in user's booking history (`/api/bookings/me`).
 */
export function useMyBookingsQuery({ enabled = true } = {}) {
  return useQuery({
    queryKey: queryKeys.bookings.me,
    queryFn: fetchMyBookings,
    enabled,
  });
}

/**
 * Book tickets mutation; invalidates event availability on completion/409 conflict
 * and invalidates user bookings on server confirmation.
 */
export function useBookTicketsMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: bookEventTickets,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.bookings.me });
      queryClient.invalidateQueries({ queryKey: queryKeys.events.all });
    },
    onError: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.events.all });
    },
  });
}

/**
 * Cancel booking mutation; syncs booking history and restored event seats.
 */
export function useCancelBookingMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: cancelBookingById,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.bookings.me });
      queryClient.invalidateQueries({ queryKey: queryKeys.events.all });
    },
    onError: (error) => {
      if (error?.response?.status === 409) {
        queryClient.invalidateQueries({ queryKey: queryKeys.bookings.me });
        queryClient.invalidateQueries({ queryKey: queryKeys.events.all });
      }
    },
  });
}
