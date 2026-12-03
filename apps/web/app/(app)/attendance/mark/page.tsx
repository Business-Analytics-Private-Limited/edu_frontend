/**
 * /attendance/mark?classId=&date=&period= : a section's register for one day (or one period, at a
 * branch that marks every period; backend ADR-0039).
 *   - one row per student (roll number order) with Present / Absent / Late / Half day / On leave
 *     (Present is pre-selected when nothing is marked yet) and a remark;
 *   - on a past day that is already marked, saving changes needs a reason (a correction);
 *   - a student moved here on a day already marked in their old section shows that mark, with
 *     a note; saving the register moves it here (changing it on a past day is a correction);
 *   - if the day can't be marked (future, holiday, weekly off, no academic year) it says why;
 *   - older than the lock period: only someone who may unlock can change it, with a reason;
 *   - each saved mark shows where it came from (device, import, leave) and links to its history.
 * Read-only for people who may only view attendance.
 */
import { ActionForm, Badge, Field, Input, PageHeader } from '@eduplatform/ui';
import { History } from 'lucide-react';
import Link from 'next/link';
import { api } from '../../../../lib/api';
import { canAt, getMe } from '../../../../lib/me';
import type { OrganizationSettings, Roster } from '../../../../lib/types';
import { saveRegister } from '../actions';
import { SOURCE_LABEL, shiftDay, STATUS_LABEL, STATUSES } from '../labels';

export default async function MarkAttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ classId?: string; date?: string; period?: string }>;
}) {
  const params = await searchParams;
  const classId = params.classId ?? '';
  const me = await getMe();
  // No date in the link: today, in the organization's time zone (YYYY-MM-DD).
  const date =
    params.date ||
    new Intl.DateTimeFormat('en-CA', {
      timeZone: (await api<OrganizationSettings>('/organization/settings')).timeZone,
    }).format(new Date());
  const first = await api<Roster>(
    `/attendance/roster?${new URLSearchParams({ classId, date, ...(params.period ? { period: params.period } : {}) })}`,
  );
  // A branch that marks every period: open period 1 when no period was chosen.
  const roster =
    first.markingMode === 'PERIOD' && first.period === 0 && first.periods.length > 0
      ? await api<Roster>(
          `/attendance/roster?${new URLSearchParams({ classId, date, period: String(first.periods[0].number) })}`,
        )
      : first;
  const place = { branchId: roster.section.branchId };
  const canMark =
    canAt(me, 'attendance.record.mark', place) &&
    !roster.blocked &&
    (!roster.locked || canAt(me, 'attendance.record.unlock', place));
  const isPast = roster.date < roster.today;
  // A past day already marked (here, or for a student moved here in their old section):
  // changing a status is a correction and needs a reason.
  const needsReason =
    roster.locked || (isPast && (roster.marked || roster.students.some((s) => s.markedIn)));
  const link = (d: string, period = roster.period) =>
    `/attendance/mark?${new URLSearchParams({ classId, date: d, ...(period ? { period: String(period) } : {}) })}`;
  const periodName = roster.periods.find((p) => p.number === roster.period)?.name;

  return (
    <>
      <PageHeader
        back={{
          href: `/attendance?${new URLSearchParams({ branchId: roster.section.branchId, date: roster.date })}`,
          label: 'Back to attendance',
        }}
        title={`Attendance · ${roster.section.label}`}
        description={`${roster.date === roster.today ? 'Today' : roster.date}${periodName ? ` · ${periodName}` : ''}${roster.academicYear ? ` · ${roster.academicYear.name}` : ''}${roster.lastMarkedBy ? ` · last saved by ${roster.lastMarkedBy.name}` : ''}`}
        actions={
          <div className="flex items-center gap-3 text-sm">
            <Link href={link(shiftDay(roster.date, -1))} className="text-primary hover:underline">
              ← Previous day
            </Link>
            {roster.date < roster.today && (
              <Link href={link(shiftDay(roster.date, 1))} className="text-primary hover:underline">
                Next day →
              </Link>
            )}
          </div>
        }
      />

      {roster.markingMode === 'PERIOD' && roster.periods.length > 0 && (
        <nav className="mb-4 flex flex-wrap gap-2" aria-label="Periods">
          {roster.periods.map((p) => (
            <Link
              key={p.id}
              href={link(roster.date, p.number)}
              className={`rounded-md border px-3 py-1.5 text-sm ${p.number === roster.period ? 'border-primary bg-primary text-primary-foreground' : 'hover:bg-accent'}`}
            >
              {p.name}
              <span className="ml-1 text-xs opacity-75">
                {p.startsAt}–{p.endsAt}
              </span>
            </Link>
          ))}
        </nav>
      )}

      {roster.blocked && (
        <p className="mb-4 rounded-md border bg-muted px-4 py-3 text-sm">{roster.blocked}</p>
      )}
      {roster.locked && !roster.blocked && (
        <p className="mb-4 rounded-md border border-warning/40 bg-warning/10 px-4 py-3 text-sm">
          This day is locked: it is more than {roster.lockDays} day(s) ago.{' '}
          {canMark
            ? 'You may still change it, with a reason.'
            : 'Ask a branch admin or the principal to change it.'}
        </p>
      )}

      {canMark ? (
        <ActionForm
          action={saveRegister.bind(null, classId, roster.date, roster.period)}
          submitLabel={roster.marked ? 'Save changes' : 'Save attendance'}
          pendingLabel="Saving…"
          className="gap-4"
        >
          <Register roster={roster} editable />
          {needsReason && (
            <Field
              label="Reason for the change"
              htmlFor="reason"
              hint="Changing a past day is a correction: it is kept with your reason"
            >
              <Input id="reason" name="reason" placeholder="e.g. Leave letter received" />
            </Field>
          )}
        </ActionForm>
      ) : (
        <Register roster={roster} editable={false} />
      )}
    </>
  );
}

/** The table of students; radio buttons when editable, the saved status otherwise. */
function Register({ roster, editable }: { roster: Roster; editable: boolean }) {
  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full text-sm">
        <thead className="bg-muted/60 text-left text-xs text-muted-foreground">
          <tr>
            <th className="px-3 py-2">Roll</th>
            <th className="px-3 py-2">Student</th>
            <th className="px-3 py-2">Attendance</th>
            <th className="px-3 py-2">Remark</th>
          </tr>
        </thead>
        <tbody>
          {roster.students.map((s) => (
            <tr key={s.studentId} className="border-t">
              <td className="px-3 py-2 text-muted-foreground">{s.rollNo ?? '—'}</td>
              <td className="px-3 py-2">
                <div className="font-medium">{s.fullName}</div>
                <div className="text-xs text-muted-foreground">{s.admissionNo}</div>
                <MarkNotes student={s} date={roster.date} period={roster.period} />
                {s.markedIn && (
                  <div className="text-xs text-warning">
                    Moved here this day: already marked in {s.markedIn}
                    {editable ? '; saving keeps it here' : ''}
                  </div>
                )}
              </td>
              <td className="px-3 py-2">
                {editable ? (
                  <div className="flex flex-wrap gap-3">
                    {STATUSES.map((option) => (
                      <label key={option.value} className="inline-flex items-center gap-1">
                        <input
                          type="radio"
                          name={`status_${s.studentId}`}
                          value={option.value}
                          defaultChecked={(s.status ?? 'PRESENT') === option.value}
                          className="accent-[var(--primary)]"
                        />
                        {option.label}
                      </label>
                    ))}
                  </div>
                ) : s.status ? (
                  <span>{STATUS_LABEL[s.status]}</span>
                ) : (
                  <span className="text-muted-foreground">Not marked</span>
                )}
              </td>
              <td className="px-3 py-2">
                {editable ? (
                  <Input
                    name={`remark_${s.studentId}`}
                    defaultValue={s.remark ?? ''}
                    className="w-full sm:w-48"
                    aria-label={`Remark for ${s.fullName}`}
                  />
                ) : (
                  (s.remark ?? '')
                )}
              </td>
            </tr>
          ))}
          {roster.students.length === 0 && (
            <tr>
              <td colSpan={4} className="px-3 py-8 text-center text-muted-foreground">
                No students in this section on this day.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

/** Where a saved mark came from, whether it was changed, and a link to its history. */
function MarkNotes({
  student,
  date,
  period,
}: {
  student: Roster['students'][number];
  date: string;
  period: number;
}) {
  if (!student.status) return null;
  return (
    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
      {student.source && student.source !== 'MANUAL' && (
        <Badge variant="outline">{SOURCE_LABEL[student.source]}</Badge>
      )}
      {student.onLeave && <Badge variant="outline">Approved leave</Badge>}
      {student.corrected && <Badge variant="warning">changed</Badge>}
      <Link
        href={`/attendance/history?${new URLSearchParams({ studentId: student.studentId, date, ...(period ? { period: String(period) } : {}) })}`}
        className="inline-flex items-center gap-1 text-primary hover:underline"
      >
        <History className="size-3" /> History
      </Link>
    </div>
  );
}
