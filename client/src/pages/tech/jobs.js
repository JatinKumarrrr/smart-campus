// Which tickets show on "My jobs" and in what order (SDLC §8.3 step 1, decision 0017).

// A job is work the technician still has to do. RESOLVED tickets wait for the reporter or an
// admin, so they stay off this screen (they are reachable from the ticket page).
export const JOB_STATUSES = ['ASSIGNED', 'IN_PROGRESS'];

export function isOverdue(ticket, now = Date.now()) {
  if (typeof ticket.overdue === 'boolean') return ticket.overdue;
  return Boolean(ticket.dueAt) && new Date(ticket.dueAt).getTime() < now;
}

// Overdue first, then the earliest due time, then the lowest id. A job with no due time goes
// last. Returns a new array.
export function sortJobs(tickets, now = Date.now()) {
  const due = (ticket) => (ticket.dueAt ? new Date(ticket.dueAt).getTime() : Infinity);
  return tickets
    .filter((ticket) => JOB_STATUSES.includes(ticket.status))
    .sort((a, b) => {
      const overdue = Number(isOverdue(b, now)) - Number(isOverdue(a, now));
      if (overdue !== 0) return overdue;
      if (due(a) !== due(b)) return due(a) < due(b) ? -1 : 1;
      return a.id - b.id;
    });
}
