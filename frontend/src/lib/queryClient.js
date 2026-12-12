import { QueryClient } from '@tanstack/react-query';

export const queryKeys = {
  auth: {
    me: ['auth', 'me'],
  },
  events: {
    all: ['events'],
    list: (params = {}) => ['events', 'list', params],
    search: (filters = {}) => ['events', 'search', filters],
    detail: (id) => ['events', 'detail', id],
    pending: ['events', 'pending'],
    mine: ['events', 'mine'],
  },
  admin: {
    admins: ['admin', 'admins'],
  },
  bookings: {
    me: ['bookings', 'me'],
  },
};

export function createAppQueryClient({ disableRetry = false } = {}) {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        refetchOnWindowFocus: false,
        retry(failureCount, error) {
          if (disableRetry) return false;
          const status = error?.response?.status;
          if (status && status >= 400 && status < 500) {
            return false;
          }
          return failureCount < 1;
        },
      },
      mutations: {
        retry: false,
      },
    },
  });
}

export const queryClient = createAppQueryClient();
