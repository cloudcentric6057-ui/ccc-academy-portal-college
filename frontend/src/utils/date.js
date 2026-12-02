const pad = (n) => String(n).padStart(2, '0');
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function parseDate(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export const today = () => toISO(new Date());

export function addDays(iso, n) {
  const d = parseDate(iso);
  d.setDate(d.getDate() + n);
  return toISO(d);
}

export const diffDays = (a, b) => Math.round((parseDate(a) - parseDate(b)) / 86400000);
export const isWeekend = (iso) => [0, 6].includes(parseDate(iso).getDay());

export function nextWeekday(iso) {
  let cur = iso;
  while (isWeekend(cur)) cur = addDays(cur, 1);
  return cur;
}

export function fmtDate(iso) {
  if (!iso) return '—';
  const d = parseDate(iso);
  return `${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()}`;
}

export function fmtShort(iso) {
  const d = parseDate(iso);
  return `${d.getDate()} ${MON[d.getMonth()]}`;
}

export const fmtDow = (iso) => DOW[parseDate(iso).getDay()];

export function fmtTime(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return `${((h + 11) % 12) + 1}:${pad(m)} ${h >= 12 ? 'PM' : 'AM'}`;
}

export function agoDate(iso) {
  if (!iso) return 'Never';
  const n = diffDays(today(), iso);
  if (n <= 0) return 'Today';
  if (n === 1) return 'Yesterday';
  return `${n} days ago`;
}

export function ago(ts) {
  if (!ts) return 'Never';
  const s = Math.round((Date.now() - ts) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} hr ago`;
  return `${Math.floor(s / 86400)} d ago`;
}
