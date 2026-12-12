import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '../../lib/queryClient.js';
import { fetchCurrentUser, loginUser, logoutUser, registerUser } from './authApi.js';

function applyAuthenticatedSession(queryClient, user) {
  queryClient.setQueryData(queryKeys.auth.me, user ?? null);
  queryClient.invalidateQueries({ queryKey: queryKeys.bookings.me });
}

function clearAuthenticatedSession(queryClient) {
  queryClient.setQueryData(queryKeys.auth.me, null);
  queryClient.removeQueries({ queryKey: queryKeys.events.all });
  queryClient.removeQueries({ queryKey: queryKeys.bookings.me });
}

/**
 * Read current session state backed by TanStack Query (`/api/auth/me`).
 */
export function useAuth() {
  const query = useQuery({
    queryKey: queryKeys.auth.me,
    queryFn: fetchCurrentUser,
    staleTime: 5 * 60 * 1000,
  });

  const user = query.data ?? null;

  return {
    user,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    isError: query.isError,
    error: query.error,
    isAuthenticated: Boolean(user),
    isAdmin: user?.role === 'ADMIN',
  };
}

/**
 * Sign in mutation that updates cached session state on success.
 */
export function useLoginMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: loginUser,
    onSuccess: (user) => {
      applyAuthenticatedSession(queryClient, user);
    },
  });
}

/**
 * Customer registration mutation that updates cached session state on success.
 */
export function useRegisterMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: registerUser,
    onSuccess: (user) => {
      applyAuthenticatedSession(queryClient, user);
    },
  });
}

/**
 * Sign out mutation that clears session, CSRF state, and user-scoped cached queries.
 */
export function useLogoutMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: logoutUser,
    onSettled: () => {
      clearAuthenticatedSession(queryClient);
    },
  });
}
