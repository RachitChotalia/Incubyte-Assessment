import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '../../lib/queryClient.js';
import { fetchEventById, fetchUpcomingEvents, searchUpcomingEvents } from './eventsApi.js';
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

/**
 * Query live single-event dossier details backed by `GET /api/events/:id`.
 */
export function useEventDetailQuery(eventId, { enabled = true } = {}) {
  return useQuery({
    queryKey: queryKeys.events.detail(eventId),
    queryFn: () => fetchEventById(eventId),
    enabled: Boolean(eventId) && enabled,
  });
}
