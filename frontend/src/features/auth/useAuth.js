import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '../../lib/queryClient.js';
import {
  fetchCurrentUser,
  loginAdminUser,
  loginUser,
  logoutUser,
  registerAdminRequest,
  registerUser,
} from './authApi.js';

function applyAuthenticatedSession(queryClient, user) {
  queryClient.setQueryData(queryKeys.auth.me, user ?? null);
  queryClient.invalidateQueries({ queryKey: queryKeys.bookings.me });
}

function clearAuthenticatedSession(queryClient) {
  queryClient.setQueryData(queryKeys.auth.me, null);
  queryClient.removeQueries({ queryKey: queryKeys.events.all });
  queryClient.removeQueries({ queryKey: queryKeys.bookings.me });
  queryClient.removeQueries({ queryKey: queryKeys.admin.admins });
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
  const role = user?.role;

  return {
    user,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    isError: query.isError,
    error: query.error,
    isAuthenticated: Boolean(user),
    isAdmin: role === 'ADMIN' || role === 'MASTER_ADMIN',
    isMasterAdmin: role === 'MASTER_ADMIN',
    isOrganiser: role === 'ORGANISER',
  };
}

/**
 * Customer / Organiser sign in mutation.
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
 * Admin / Master Admin sign in mutation via dedicated `/auth/admin/login`.
 */
export function useAdminLoginMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: loginAdminUser,
    onSuccess: (user) => {
      applyAuthenticatedSession(queryClient, user);
    },
  });
}

/**
 * Customer / Organiser registration mutation.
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
 * Admin request submission mutation (does not create an active session until Master Admin approval).
 */
export function useAdminRegisterMutation() {
  return useMutation({
    mutationFn: registerAdminRequest,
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
