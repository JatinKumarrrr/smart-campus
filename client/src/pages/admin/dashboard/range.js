// Date-range helpers for the dashboard. The server counts IST calendar days, both included,
// at most 366 days (decision 0022). These checks only stop a request that would get a 400;
// the server still decides what is counted.

export const MAX_RANGE_DAYS = 366;
export const DEFAULT_RANGE_DAYS = 30;
const MS_PER_DAY = 24 * 60 * 60 * 1000;
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

// "YYYY-MM-DD" → days since 1970-01-01, or null for a malformed or impossible date (2026-02-30).
function dayNumber(value) {
  const match = DATE_RE.exec(value ?? '');
  if (!match) return null;
  const [, y, m, d] = match.map(Number);
  const time = Date.UTC(y, m - 1, d);
  const date = new Date(time);
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) {
    return null;
  }
  return time / MS_PER_DAY;
}

function fromDayNumber(days) {
  return new Date(days * MS_PER_DAY).toISOString().slice(0, 10);
}

// Today's date in India, whatever the viewer's device is set to.
export function istToday(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

export function addDays(value, days) {
  return fromDayNumber(dayNumber(value) + days);
}

// The last `days` days, today included (default 30, as the server).
export function lastDays(days = DEFAULT_RANGE_DAYS, now = new Date()) {
  const to = istToday(now);
  return { from: addDays(to, -(days - 1)), to };
}

// Number of days in the range, both ends included.
export function rangeDays(from, to) {
  return dayNumber(to) - dayNumber(from) + 1;
}

// null when the range is fine, otherwise { field, message } for the input to show.
export function rangeError({ from, to }) {
  if (dayNumber(from) === null) return { field: 'from', message: 'Enter a valid date.' };
  if (dayNumber(to) === null) return { field: 'to', message: 'Enter a valid date.' };
  if (dayNumber(from) > dayNumber(to)) {
    return { field: 'to', message: 'The end date must be on or after the start date.' };
  }
  if (rangeDays(from, to) > MAX_RANGE_DAYS) {
    return { field: 'to', message: `Choose at most ${MAX_RANGE_DAYS} days.` };
  }
  return null;
}

// "22 Oct 2026" for an IST calendar date.
export function formatDay(value) {
  const days = dayNumber(value);
  if (days === null) return value ?? '';
  return new Date(days * MS_PER_DAY).toLocaleDateString('en-GB', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

// "22 Oct" (short, for chart axes).
export function formatShortDay(value) {
  const days = dayNumber(value);
  if (days === null) return value ?? '';
  return new Date(days * MS_PER_DAY).toLocaleDateString('en-GB', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'short',
  });
}
