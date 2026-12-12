import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '../../lib/queryClient.js';
import { fetchUpcomingEvents, searchUpcomingEvents } from './eventsApi.js';
import { serializeEventFiltersToParams } from './filterUtils.js';

/**
 * Query upcoming events or search results based on active URL filter parameters.
 */
export function useEventsQuery(filters = {}, { enabled = true } = {}) {
  const cleanParams = serializeEventFiltersToParams(filters);
  const isFiltered = Object.keys(cleanParams).length > 0;

  return useQuery({
    queryKey: isFiltered ? queryKeys.events.search(cleanParams) : queryKeys.events.list(),
    queryFn: () => (isFiltered ? searchUpcomingEvents(cleanParams) : fetchUpcomingEvents()),
    enabled,
  });
}
