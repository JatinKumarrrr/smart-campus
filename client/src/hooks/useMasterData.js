import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { cleanParams, createResource, listResource, updateResource } from '../api/masterData.js';

// TanStack Query wrappers for the master-data lists. Every key starts with 'master', so one
// save refreshes every list (a renamed block shows up in the rooms and assets lists too).
const ROOT = 'master';

// One page of a list. While the next page loads, the previous rows stay on screen.
export function useResourceList(resource, params, options = {}) {
  return useQuery({
    queryKey: [ROOT, resource, cleanParams(params)],
    queryFn: () => listResource(resource, params),
    placeholderData: keepPreviousData,
    ...options,
  });
}

// Choices for a dropdown: up to 100 rows, the API maximum (decision 0008 notes the limit).
export function useResourceOptions(resource, params = {}, options = {}) {
  const query = useQuery({
    queryKey: [ROOT, resource, 'options', cleanParams(params)],
    queryFn: () => listResource(resource, { ...params, page: 1, pageSize: 100 }),
    staleTime: 60_000,
    ...options,
  });
  return { ...query, items: query.data?.data ?? [] };
}

// Create (no id) or update (id: sends only the changed fields).
export function useSaveResource(resource) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }) =>
      id ? updateResource(resource, id, body) : createResource(resource, body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [ROOT] });
      // An admin may have renamed themself: refresh the name in the header too.
      if (resource === 'users') queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
    },
  });
}
