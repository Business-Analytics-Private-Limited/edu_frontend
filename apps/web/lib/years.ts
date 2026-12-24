/**
 * Which academic year a year list in a form starts on.
 *
 *   const startYear = startingYearId(openYears, await getToday());
 *   <Select name="academicYearId" required defaultValue={startYear ?? ''}>
 *     {!startYear && <option value="">Choose the year…</option>}
 *
 * The current year (ACTIVE); else the open year that includes today; else, when only one year
 * is open, that one; else none, and the user must choose. Never simply the first in the list:
 * the API lists the newest year first, so while no year is marked current, students would
 * quietly go into NEXT year (an import into 2027-28 in November 2026).
 */
import type { AcademicYear } from './types';

/** `today`: YYYY-MM-DD in the organization's time zone (getToday() in lib/organization.ts). */
export function startingYearId(years: AcademicYear[], today: string): string | undefined {
  const open = years.filter((y) => y.status !== 'CLOSED');
  return (
    open.find((y) => y.status === 'ACTIVE') ??
    open.find((y) => y.startsOn.slice(0, 10) <= today && today <= y.endsOn.slice(0, 10)) ??
    (open.length === 1 ? open[0] : undefined)
  )?.id;
}
