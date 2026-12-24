/**
 * Dates and times on the screen, the same everywhere: day first ("3 Dec 2026", "09:05"), and
 * moments in the organization's time zone, not the server's (which is usually UTC: between
 * midnight and 05:30 in India it is still "yesterday" there).
 *
 *   niceDay('2026-12-03')                   "3 Dec 2026"            a date without a time
 *   dayAndTime(log.createdAt, timeZone)     "3 Dec 2026, 09:05"     a moment
 *   todayIn(timeZone)                       "2026-12-03"            for date fields and the API
 *
 * Pages get the time zone and today from lib/organization.ts.
 */

/** Today as YYYY-MM-DD in a time zone. */
export function todayIn(timeZone: string): string {
  return dayIn(new Date(), timeZone);
}

/** The day (YYYY-MM-DD) of a moment in a time zone. */
function dayIn(moment: Date, timeZone: string): string {
  // en-CA writes dates as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(moment);
}

/** Another day: shiftDay('2026-12-03', -30) */
export function shiftDay(day: string, by: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + by);
  return d.toISOString().slice(0, 10);
}

/** "3 Dec 2026" of a date without a time (e.g. a date of birth). */
export function niceDay(day: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${day.slice(0, 10)}T00:00:00Z`));
}

/** "09:05" of a moment, in the organization's time zone. */
export function clock(iso: string | null, timeZone: string): string {
  if (!iso) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(iso));
}

/** "3 Dec 2026" of a moment, in the organization's time zone. */
export function dayOf(iso: string, timeZone: string): string {
  return niceDay(dayIn(new Date(iso), timeZone));
}

/** "3 Dec 2026, 09:05" of a moment, in the organization's time zone. */
export function dayAndTime(iso: string, timeZone: string): string {
  return `${dayOf(iso, timeZone)}, ${clock(iso, timeZone)}`;
}
