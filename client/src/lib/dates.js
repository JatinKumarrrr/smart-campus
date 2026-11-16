// Date helpers for forms and tables.

const pad = (n) => String(n).padStart(2, '0');

// A timestamp as "YYYY-MM-DD" in the viewer's time zone, for <input type="date">.
export function toDateInput(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// "YYYY-MM-DD" from a date input → ISO timestamp at local midnight.
export function fromDateInput(value) {
  return new Date(`${value}T00:00:00`).toISOString();
}

// "12 Aug 2026". Date-only strings ("2026-08-12") are shown as that calendar day.
export function formatDate(value) {
  if (!value) return '—';
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00`) : new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

// "16 Nov 2026, 3:45 pm" in the viewer's time zone (staff pages), or "—".
export function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

// "3 days", "5 h", "20 min" for a length of time in milliseconds.
export function durationText(ms) {
  const minutes = Math.max(1, Math.round(Math.abs(ms) / 60000));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours} h`;
  const days = Math.round(hours / 24);
  return `${days} days`;
}

// Public pages show every date and time in Indian Standard Time, whatever the viewer's device
// is set to (project owner's rule, P2-T6).
export const PUBLIC_TIME_ZONE = 'Asia/Kolkata';

// "16 Nov 2026, 3:45 pm IST", or "—" when missing or invalid.
export function formatDateTimeIst(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  const text = date.toLocaleString('en-GB', {
    timeZone: PUBLIC_TIME_ZONE,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
  return `${text} IST`;
}

// "just now", "5 minutes ago", "3 days ago". Time zones do not matter for a difference.
export function timeAgo(value, now = Date.now()) {
  const then = new Date(value).getTime();
  if (Number.isNaN(then)) return '';
  const minutes = Math.max(0, Math.floor((now - then) / 60000));
  if (minutes < 1) return 'just now';
  const plural = (n, unit) => `${n} ${unit}${n === 1 ? '' : 's'} ago`;
  if (minutes < 60) return plural(minutes, 'minute');
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return plural(hours, 'hour');
  return plural(Math.floor(hours / 24), 'day');
}
