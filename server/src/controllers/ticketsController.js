import * as ticketActionService from '../services/ticketActionService.js';
import * as ticketQueryService from '../services/ticketQueryService.js';

// Reads validated input, calls one service, returns { data }. The actor is always req.user
// (from the JWT), never the request body (SDLC §15).
export async function list(req, res) {
  const { items, meta } = await ticketQueryService.listTickets(req.validatedQuery, req.user);
  res.json({ data: items, meta });
}

export async function get(req, res) {
  res.json({ data: await ticketQueryService.getTicket(req.validatedParams.id, req.user) });
}

export async function assign(req, res) {
  res.json({
    data: await ticketActionService.assign(req.validatedParams.id, req.validated, req.user),
  });
}

export async function reject(req, res) {
  res.json({
    data: await ticketActionService.reject(req.validatedParams.id, req.validated, req.user),
  });
}

export async function merge(req, res) {
  res.json({
    data: await ticketActionService.merge(req.validatedParams.id, req.validated, req.user),
  });
}
