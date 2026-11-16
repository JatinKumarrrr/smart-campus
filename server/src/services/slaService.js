// SLA rule (SDLC §14.2). Pure function: no database, targets from rules.js.
import { SLA_HOURS } from '../config/rules.js';

const MS_PER_HOUR = 60 * 60 * 1000; // unit conversion, not a rule

// Returns a new Date: `from` plus the resolve target for this priority. `from` is not changed.
// Callers pass the ticket's createdAt, or the reopen / priority-change time.
export function dueAt(priority, from) {
  const hours = SLA_HOURS[priority];
  if (hours === undefined) {
    throw new Error(`dueAt: unknown priority "${priority}".`);
  }
  if (!(from instanceof Date) || Number.isNaN(from.getTime())) {
    throw new Error('dueAt: "from" must be a valid Date.');
  }
  return new Date(from.getTime() + hours * MS_PER_HOUR);
}
