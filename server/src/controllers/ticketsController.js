import * as ticketActionService from '../services/ticketActionService.js';
import * as ticketQueryService from '../services/ticketQueryService.js';
import * as ticketWorkService from '../services/ticketWorkService.js';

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

export async function start(req, res) {
  res.json({ data: await ticketWorkService.start(req.validatedParams.id, req.user) });
}

// Logs and comments create a row, so they answer 201.
export async function addLog(req, res) {
  res.status(201).json({
    data: await ticketWorkService.addLog(req.validatedParams.id, req.validated, req.user),
  });
}

export async function close(req, res) {
  res.json({ data: await ticketWorkService.close(req.validatedParams.id, req.user) });
}

export async function reopen(req, res) {
  res.json({
    data: await ticketWorkService.reopen(req.validatedParams.id, req.validated, req.user),
  });
}

export async function addComment(req, res) {
  res.status(201).json({
    data: await ticketWorkService.addComment(req.validatedParams.id, req.validated, req.user),
  });
}
