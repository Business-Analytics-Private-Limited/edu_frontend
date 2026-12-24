/**
 * Dates and times in the console, the same everywhere: day first, in India's time (EduPlatform's
 * staff work there), not the server's time zone.
 *
 *   dayOf(org.createdAt)           "3 Dec 2026"
 *   dayAndTime(entry.createdAt)    "3 Dec 2026, 09:05"
 */
const TIME_ZONE = 'Asia/Kolkata';

export function dayOf(iso: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: TIME_ZONE,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(iso));
}

export function dayAndTime(iso: string): string {
  const time = new Intl.DateTimeFormat('en-GB', {
    timeZone: TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(iso));
  return `${dayOf(iso)}, ${time}`;
}
