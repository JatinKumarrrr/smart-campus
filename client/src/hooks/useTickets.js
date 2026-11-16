import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { cleanParams } from '../api/masterData.js';
import { fetchTicket, listTickets, ticketAction } from '../api/tickets.js';

// TanStack Query wrappers for the staff ticket screens. Every key starts with 'tickets', so
// one action refreshes the queue and every open detail page from the server.
const ROOT = 'tickets';

// A 4xx (bad id, not found, not yours) cannot change by asking again.
const retryServerErrors = (count, error) => {
  const status = error?.response?.status;
  return count < 1 && !(status >= 400 && status < 500);
};

export function useTicketList(params, options = {}) {
  return useQuery({
    queryKey: [ROOT, 'list', cleanParams(params)],
    queryFn: () => listTickets(params),
    placeholderData: keepPreviousData,
    ...options,
  });
}

export function useTicket(id, options = {}) {
  return useQuery({
    queryKey: [ROOT, 'detail', id],
    queryFn: () => fetchTicket(id),
    retry: retryServerErrors,
    retryDelay: 300,
    ...options,
  });
}

// One action on one ticket. After success or failure (a 409 means it changed meanwhile),
// every ticket query reloads from the server.
export function useTicketAction(id) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ action, body }) => ticketAction(id, action, body),
    onSettled: () => queryClient.invalidateQueries({ queryKey: [ROOT] }),
  });
}
