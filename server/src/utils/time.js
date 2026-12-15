// All dates follow Indian time (IST), even if the server runs in another time zone.
export const istDay = (d = new Date()) => new Date(d).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }); // "YYYY-MM-DD"
export const istStart = (day) => new Date(`${day}T00:00:00+05:30`);
export const istEnd = (day) => new Date(`${day}T23:59:59.999+05:30`);
export const istNoon = (day) => new Date(`${day}T12:00:00+05:30`);
export const isDay = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');

// Indian financial year label for a date, e.g. "26-27" for April 2026 – March 2027
export function financialYear(d = new Date()) {
  const [y, m] = istDay(d).split('-').map(Number);
  const start = m >= 4 ? y : y - 1;
  return `${String(start).slice(2)}-${String(start + 1).slice(2)}`;
}

export const isSunday = (day) => new Date(`${day}T12:00:00+05:30`).getUTCDay() === 0;
export const isMonth = (s) => /^\d{4}-\d{2}$/.test(s || '');

// First and last day of a month: monthRange('2026-12') -> { from: '2026-12-01', to: '2026-12-31' }
export function monthRange(month) {
  const [y, m] = month.split('-').map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { from: `${month}-01`, to: `${month}-${String(last).padStart(2, '0')}`, last };
}

// Every day from `from` to `to` (inclusive), as YYYY-MM-DD
export function daysBetween(from, to) {
  const out = [];
  const d = new Date(`${from}T00:00:00Z`);
  const end = new Date(`${to}T00:00:00Z`);
  while (d <= end && out.length < 400) {
    out.push(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return out;
}

// Working days (Monday–Saturday) between two days
export const workingDays = (from, to) => daysBetween(from, to).filter((d) => !isSunday(d));
