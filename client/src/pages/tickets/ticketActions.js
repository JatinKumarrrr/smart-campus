import { ADMIN, TECHNICIAN } from '../../lib/roles.js';

// Which header actions this user may take on this ticket now (SDLC §9 table, §7 matrix,
// decision 0016). The server checks again; this only hides buttons that would fail.
// "log" (Add log, which can also resolve) is for Admin and the assigned technician while the
// ticket is IN_PROGRESS (P2-T8, decision 0017).
export function availableActions(ticket, user) {
  const isAdmin = user?.role === ADMIN;
  const isAssignedTech = user?.role === TECHNICIAN && ticket.assignedToId === user.id;

  switch (ticket.status) {
    case 'SUBMITTED':
      return isAdmin ? ['assign', 'reject', 'merge'] : [];
    case 'ASSIGNED':
      if (isAdmin) return ['reassign', 'start'];
      return isAssignedTech ? ['start'] : [];
    case 'IN_PROGRESS':
      return isAdmin || isAssignedTech ? ['log'] : [];
    case 'RESOLVED':
      return isAdmin ? ['close', 'reopen'] : [];
    default:
      return [];
  }
}

// Admin, or the technician the ticket is assigned to, may comment in any status (decision 0014).
export function canComment(ticket, user) {
  if (user?.role === ADMIN) return true;
  return user?.role === TECHNICIAN && ticket.assignedToId === user.id;
}
