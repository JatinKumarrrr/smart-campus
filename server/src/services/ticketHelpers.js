// Small helpers shared by the staff ticket services (ticketActionService, ticketWorkService).
// See decision 0014 section 2 for how every action runs.
import { AppError } from '../lib/errors.js';

export const TICKET_SELECT = {
  id: true,
  reference: true,
  status: true,
  assignedToId: true,
  priority: true,
  assetId: true,
  createdAt: true,
};

export const fieldError = (field, message) =>
  new AppError(400, 'VALIDATION_ERROR', 'The request is not valid.', [{ field, message }]);

export async function loadTicket(tx, id) {
  const ticket = await tx.ticket.findUnique({ where: { id }, select: TICKET_SELECT });
  if (!ticket) {
    throw new AppError(404, 'NOT_FOUND', 'Ticket not found.');
  }
  return ticket;
}

// Compare-and-set: the update happens only if the ticket is still in the state we checked.
// Two requests at the same moment cannot both win; the loser gets 409.
export async function compareAndSet(tx, where, data) {
  const { count } = await tx.ticket.updateMany({ where, data });
  if (count === 0) {
    throw new AppError(409, 'INVALID_TRANSITION', 'The ticket changed meanwhile. Reload it.');
  }
}

// §7: a technician may act only on a ticket assigned to them; an admin on any ticket.
// Used where no state-machine row does this check (comments, logs that do not resolve).
export function requireAssignedOrAdmin(ticket, actor) {
  if (actor.role === 'ADMIN') return;
  if (actor.role !== 'TECHNICIAN' || ticket.assignedToId !== actor.id) {
    throw new AppError(403, 'FORBIDDEN', 'This ticket is not assigned to you.');
  }
}
