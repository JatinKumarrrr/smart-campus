import { ADMIN } from '../../lib/roles.js';

// Outcomes of a maintenance log (Prisma LogOutcome, SDLC §8.3).
export const LOG_OUTCOMES = [
  { value: 'REPAIRED', label: 'Repaired' },
  { value: 'PART_REPLACED', label: 'Part replaced' },
  { value: 'ASSET_REPLACED', label: 'Asset replaced' },
  { value: 'NOT_FIXED', label: 'Not fixed' },
  { value: 'NO_FAULT_FOUND', label: 'No fault found' },
];

// Whether "Mark as resolved" may be on for this outcome and role (SDLC §9, decision 0014 §6).
// The server checks again; this only stops the user from sending a request that would fail.
// - NOT_FIXED can never resolve.
// - NO_FAULT_FOUND may resolve only when an Admin logs it.
export function resolveRule(outcome, role) {
  if (outcome === 'NOT_FIXED') {
    return { disabled: true, note: 'A log with Not fixed keeps the job In progress.' };
  }
  if (outcome === 'NO_FAULT_FOUND' && role !== ADMIN) {
    return { disabled: true, note: 'Only an admin can resolve a job with No fault found.' };
  }
  if (!outcome) {
    return { disabled: true, note: 'Choose an outcome first.' };
  }
  return {
    disabled: false,
    note: 'Tick this if the fault is fixed. The ticket moves to Resolved.',
  };
}

// A cost or hours field: blank is fine, otherwise a number from 0 up to `max` with at most
// 2 decimals (the server's rule, validators/tickets.js). Returns an error text or null.
export function checkAmount(value, max) {
  const text = String(value ?? '').trim();
  if (text === '') return null;
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return 'Enter a number, 0 or more, with at most 2 decimals.';
  if (Number(text) > max) return `Use at most ${max.toLocaleString('en-IN')}.`;
  return null;
}

export const COST_MAX = 99999999.99;
export const HOURS_MAX = 9999.99;
export const TEXT_MAX = 1000;
