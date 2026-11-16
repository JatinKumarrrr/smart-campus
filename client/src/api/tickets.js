import apiClient from './client.js';
import { cleanParams } from './masterData.js';

// Calls for the staff ticket endpoints (SDLC §15 "Tickets", decision 0014).

// Statuses in which a ticket is still being worked on (rules.js OPEN_STATUSES). Used for the
// overdue text and the merge targets.
export const OPEN_STATUSES = ['SUBMITTED', 'ASSIGNED', 'IN_PROGRESS'];

// Returns the whole answer: { data: [...], meta: { page, pageSize, total } }.
export async function listTickets(params) {
  const response = await apiClient.get('/tickets', { params: cleanParams(params) });
  return response.data;
}

export async function fetchTicket(id) {
  const response = await apiClient.get(`/tickets/${id}`);
  return response.data.data;
}

// assign, reject, merge, start, close, reopen, comments. Each returns the ticket detail as the
// caller sees it.
export async function ticketAction(id, action, body = {}) {
  const response = await apiClient.post(`/tickets/${id}/${action}`, body);
  return response.data.data;
}
