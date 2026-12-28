/** Worker pay rules: 10 GHS for a full 6-hour day, paid hourly, paid out every two weeks. */
export const DAILY_HOURS = 6;
export const DAILY_PAY_GHS = 10;
export const HOURLY_RATE_GHS = DAILY_PAY_GHS / DAILY_HOURS;
export const GHS_PER_USD = 11.6; // 10 GHS ≈ $0.86
export const IDLE_MINUTES = 10;
/** First pay period starts Monday 5 Jan 2026; each period is 14 days. */
const ANCHOR = Date.UTC(2026, 0, 5);
const DAY = 86_400_000;

/** Paid hours for one day are capped at the 6-hour working day. */
export function paidHours(activeSeconds: number) {
  return Math.min(DAILY_HOURS, Math.max(0, activeSeconds) / 3600);
}
export const payFor = (hours: number) => Math.round(hours * HOURLY_RATE_GHS * 100) / 100;
export const toUsd = (ghs: number) => Math.round((ghs / GHS_PER_USD) * 100) / 100;

export function payPeriod(now = new Date()) {
  const n = Math.floor((Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - ANCHOR) / (14 * DAY));
  const start = new Date(ANCHOR + n * 14 * DAY);
  const end = new Date(start.getTime() + 13 * DAY);
  const payday = new Date(start.getTime() + 14 * DAY);
  const d = (x: Date) => x.toISOString().slice(0, 10);
  return { start: d(start), end: d(end), payday: d(payday) };
}

/** Sum active seconds per day, cap each day, return totals. */
export function summarise(shifts: { work_date: string; active_seconds: number }[], additions: { work_date: string; hours: number; amount_ghs?: number | null }[] = []) {
  const perDay = new Map<string, number>();
  for (const s of shifts) perDay.set(s.work_date, (perDay.get(s.work_date) ?? 0) + s.active_seconds);
  let hours = 0;
  let earnings = 0;
  for (const secs of perDay.values()) hours += paidHours(secs);
  for (const entry of additions) {
    if (entry.amount_ghs != null) earnings += Number(entry.amount_ghs);
    else hours += Number(entry.hours);
    if (!perDay.has(entry.work_date)) perDay.set(entry.work_date, 0);
  }
  hours = Math.round(hours * 100) / 100;
  return { hours, ghs: Math.round((payFor(hours) + earnings) * 100) / 100, days: perDay.size };
}
