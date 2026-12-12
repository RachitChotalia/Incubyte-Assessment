import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '../../lib/queryClient.js';
import {
  addEventSeats,
  approveEvent,
  createEvent,
  deleteEvent,
  fetchMyOrganiserEvents,
  fetchPendingEvents,
  fetchUpcomingEvents,
  rejectEvent,
  updateEvent,
} from '../events/eventsApi.js';
import { approveAdminUser, fetchAdminUsers, rejectAdminUser } from './adminApi.js';

export function useAdminEventsQuery({ enabled = true } = {}) {
  return useQuery({
    queryKey: queryKeys.events.list({ includePast: true }),
    queryFn: () => fetchUpcomingEvents({ includePast: true }),
    enabled,
  });
}

export function usePendingEventsQuery({ enabled = true } = {}) {
  return useQuery({
    queryKey: queryKeys.events.pending,
    queryFn: fetchPendingEvents,
    enabled,
  });
}

export function useMyOrganiserEventsQuery({ enabled = true } = {}) {
  return useQuery({
    queryKey: queryKeys.events.mine,
    queryFn: fetchMyOrganiserEvents,
    enabled,
  });
}

export function useAdminUsersQuery({ enabled = true } = {}) {
  return useQuery({
    queryKey: queryKeys.admin.admins,
    queryFn: fetchAdminUsers,
    enabled,
  });
}

function useEventMutation(mutationFn) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.events.all });
    },
  });
}

export function useCreateEventMutation() {
  return useEventMutation(createEvent);
}

export function useUpdateEventMutation() {
  return useEventMutation(updateEvent);
}

export function useDeleteEventMutation() {
  return useEventMutation(deleteEvent);
}

export function useAddSeatsMutation() {
  return useEventMutation(addEventSeats);
}

export function useApproveEventMutation() {
  return useEventMutation(approveEvent);
}

export function useRejectEventMutation() {
  return useEventMutation(rejectEvent);
}

function useAdminUserMutation(mutationFn) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.admins });
    },
  });
}

export function useApproveAdminMutation() {
  return useAdminUserMutation(approveAdminUser);
}

export function useRejectAdminMutation() {
  return useAdminUserMutation(rejectAdminUser);
}
