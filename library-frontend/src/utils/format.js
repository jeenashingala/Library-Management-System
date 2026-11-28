export function todayISO() {
  const now = new Date();
  const offset = now.getTimezoneOffset();
  const local = new Date(now.getTime() - offset * 60 * 1000);
  return local.toISOString().slice(0, 10);
}

export function addDaysISO(days, baseDateStr) {
  const base = baseDateStr ? new Date(`${baseDateStr}T00:00:00`) : new Date();
  base.setDate(base.getDate() + days);
  const offset = base.getTimezoneOffset();
  const local = new Date(base.getTime() - offset * 60 * 1000);
  return local.toISOString().slice(0, 10);
}

export function toInputDate(value) {
  if (!value) return '';
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) {
    return value.slice(0, 10);
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
}

export function formatDate(value) {
  if (!value) return '—';
  const normalized =
    typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
      ? `${value}T00:00:00`
      : value;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function isPastDue(dueDate, status) {
  if (!dueDate || status === 'Returned') return false;
  return toInputDate(dueDate) < todayISO();
}

export function daysOverdue(dueDate, status) {
  if (!isPastDue(dueDate, status)) return 0;
  const due = new Date(`${toInputDate(dueDate)}T00:00:00`);
  const today = new Date(`${todayISO()}T00:00:00`);
  return Math.max(0, Math.round((today - due) / (1000 * 60 * 60 * 24)));
}

export function getInitials(name) {
  if (!name) return '?';
  const parts = String(name).trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function extractApiError(err, fallback = 'An unexpected error occurred') {
  const msg = err?.response?.data?.message;
  if (Array.isArray(msg)) return msg.join(', ');
  if (typeof msg === 'string' && msg.trim()) return msg;
  if (err?.message === 'Network Error') {
    return 'Cannot reach backend server (http://localhost:3000). Ensure the NestJS API is running.';
  }
  return err?.message || fallback;
}
