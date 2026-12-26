export interface Local { date: string; hour: number; dow: number; month: number }
/** Fast zoned parts: offsets are cached per quarter hour, so DST changes stay exact. */
export function zoner(tz: string) {
  const f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
  const cache = new Map<number, number>(); const Q = 900_000;
  const offset = (t: number) => {
    const q = Math.floor(t / Q); let o = cache.get(q);
    if (o === undefined) { const p: any = {}; for (const x of f.formatToParts(q * Q)) p[x.type] = Number(x.value); o = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - q * Q; cache.set(q, o); }
    return o;
  };
  const local = (iso: string): Local => { const t = Date.parse(iso); const d = new Date(t + offset(t)); return { date: d.toISOString().slice(0, 10), hour: d.getUTCHours(), dow: d.getUTCDay(), month: d.getUTCMonth() }; };
  /** UTC instant of local midnight. */
  const midnight = (date: string) => { const wall = Date.parse(date + 'T00:00:00Z'); let t = wall - offset(wall); t = wall - offset(t); return new Date(t).toISOString(); };
  return { local, midnight };
}
export const addDays = (d: string, n: number) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
export const dayDiff = (a: string, b: string) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5);
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const fmtDate = (d: string, long = false) => new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: long ? 'long' : 'short', day: 'numeric' }).format(new Date(d + 'T12:00:00Z'));

export function streak(dates: string[]) {
  let best = { length: 0, start: '', end: '' }, cur = { length: 0, start: '', end: '' };
  for (const d of dates) { if (cur.end && dayDiff(cur.end, d) === 1) { cur = { ...cur, length: cur.length + 1, end: d }; } else cur = { length: 1, start: d, end: d }; if (cur.length > best.length) best = cur; }
  return best;
}
export function longestGap(dates: string[]) {
  let g = { days: 0, start: '', end: '' };
  for (let i = 1; i < dates.length; i++) { const n = dayDiff(dates[i - 1], dates[i]) - 1; if (n > g.days) g = { days: n, start: addDays(dates[i - 1], 1), end: addDays(dates[i], -1) }; }
  return g;
}
