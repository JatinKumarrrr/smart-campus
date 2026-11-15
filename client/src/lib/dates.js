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
