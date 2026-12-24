/**
 * /attendance?branchId=&date= : a branch's day at a glance. Every section with its number of
 * students, whether attendance is marked (in period mode: how many periods), and the counts;
 * "Mark" / "Open" goes to the register. "Mark all present" marks the chosen unmarked sections
 * in one go (backend ADR-0039). Defaults: your first branch, today (in the organization's time
 * zone).
 */
import {
  ActionForm,
  Badge,
  Button,
  Checkbox,
  EmptyState,
  Field,
  Input,
  PageHeader,
  Select,
  Table,
  TableHead,
  Td,
  Th,
} from '@eduplatform/ui';
import { ClipboardCheck } from 'lucide-react';
import Link from 'next/link';
import { api } from '../../../lib/api';
import { can, canAt, getMe } from '../../../lib/me';
import type { Branch, DailySummary } from '../../../lib/types';
import { bulkMark, markBandhDay } from './actions';
import { MODE_LABEL, shiftDay, STATUSES } from './labels';
import { branchName } from '../../../lib/places';

export default async function AttendanceTodayPage({
  searchParams,
}: {
  searchParams: Promise<{ branchId?: string; date?: string }>;
}) {
  const params = await searchParams;
  const me = await getMe();
  const branches = (can(me, 'platform.branch.view') ? await api<Branch[]>('/branches') : []).filter(
    (b) =>
      canAt(me, 'attendance.record.view', { branchId: b.id }) ||
      canAt(me, 'attendance.record.mark', { branchId: b.id }),
  );
  const branch = branches.find((b) => b.id === params.branchId) ?? branches[0];
  if (!branch) {
    return (
      <>
        <PageHeader title="Attendance" />
        <EmptyState
          icon={<ClipboardCheck />}
          title="No branch"
          description="Your roles do not include attendance at any branch."
        />
      </>
    );
  }

  // Without a date: ask the API for today's (it knows the organization's time zone).
  const first = await api<DailySummary>(
    `/attendance/daily-summary?${new URLSearchParams({ branchId: branch.id, date: params.date ?? new Date().toISOString().slice(0, 10) })}`,
  );
  const summary =
    params.date || first.date === first.today
      ? first
      : await api<DailySummary>(
          `/attendance/daily-summary?${new URLSearchParams({ branchId: branch.id, date: first.today })}`,
        );
  const link = (date: string) =>
    `/attendance?${new URLSearchParams({ branchId: branch.id, date })}`;
  const canMark = canAt(me, 'attendance.record.mark', { branchId: branch.id });
  const unmarked = summary.sections.filter((row) => !row.marked && row.students > 0);

  return (
    <>
      <PageHeader
        title="Attendance"
        description={`${branch.name} · ${summary.date === summary.today ? 'today' : summary.date}${summary.academicYear ? ` · ${summary.academicYear.name}` : ''} · marked ${MODE_LABEL[summary.markingMode].toLowerCase()}`}
      />

      <form className="mb-4 flex flex-wrap items-end gap-3">
        {branches.length > 1 && (
          <Field label="Branch" htmlFor="branchId">
            <Select
              id="branchId"
              name="branchId"
              defaultValue={branch.id}
              className="w-full sm:w-56"
            >
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {branchName(b)}
                </option>
              ))}
            </Select>
          </Field>
        )}
        <Field label="Date" htmlFor="date">
          <Input
            id="date"
            name="date"
            type="date"
            defaultValue={summary.date}
            max={summary.today}
          />
        </Field>
        <Button type="submit" variant="outline">
          Show
        </Button>
        <Link
          href={link(shiftDay(summary.date, -1))}
          className="text-sm text-primary hover:underline"
        >
          ← Previous day
        </Link>
        {summary.date < summary.today && (
          <Link
            href={link(shiftDay(summary.date, 1))}
            className="text-sm text-primary hover:underline"
          >
            Next day →
          </Link>
        )}
      </form>

      {!summary.workingDay && (
        <p className="mb-4 rounded-md border bg-muted px-4 py-3 text-sm">
          Not a working day: {summary.reason}
        </p>
      )}

      {canAt(me, 'attendance.calendar.update', { branchId: branch.id }) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card px-4 py-3">
          <div className="text-xs text-muted-foreground">
            Sudden bandh or holiday with special classes? Keep Present marks and mark remaining
            unmarked students as <span className="font-medium text-foreground">Holiday</span> (not
            Absent).
          </div>
          <ActionForm
            action={markBandhDay.bind(null, branch.id, summary.date)}
            submitLabel="Mark rest as Holiday / Bandh"
            submitVariant="outline"
            submitSize="sm"
            confirmMessage={`Mark all unmarked students on ${summary.date} as Holiday? Existing Present marks will be kept.`}
          >
            <Input
              name="reason"
              maxLength={200}
              aria-label="Reason"
              placeholder="Reason, e.g. City bandh"
              className="w-full sm:w-56"
            />
          </ActionForm>
        </div>
      )}

      <Table>
        <TableHead>
          <tr>
            <Th>Section</Th>
            <Th>Students</Th>
            <Th>Marked</Th>
            {STATUSES.map((s) => (
              <Th key={s.value} title={s.label}>
                {s.short}
              </Th>
            ))}
            <Th />
          </tr>
        </TableHead>
        <tbody>
          {summary.sections.map((row) => (
            <tr key={row.section.id}>
              <Td className="font-medium">{row.section.name}</Td>
              <Td>{row.students}</Td>
              <Td>
                {summary.markingMode === 'PERIOD' && row.marked ? (
                  <Badge variant={row.periodsMarked === summary.periods ? 'success' : 'warning'}>
                    {row.periodsMarked} of {summary.periods} periods
                  </Badge>
                ) : row.marked ? (
                  <Badge variant="success">Marked</Badge>
                ) : (
                  <Badge variant={summary.workingDay ? 'warning' : 'outline'}>Not marked</Badge>
                )}
              </Td>
              {STATUSES.map((s) => (
                <Td key={s.value}>{row.marked ? row.counts[s.value] : '—'}</Td>
              ))}
              <Td className="text-right">
                <Link
                  href={`/attendance/mark?${new URLSearchParams({ classId: row.section.id, date: summary.date })}`}
                  className="text-sm font-medium text-primary hover:underline"
                >
                  {!row.marked && canMark && summary.workingDay ? 'Mark' : 'Open'}
                </Link>
              </Td>
            </tr>
          ))}
          {summary.sections.length === 0 && (
            <tr>
              <Td colSpan={9} className="py-8 text-center text-muted-foreground">
                No sections with students at this branch
                {summary.academicYear ? '' : ' (no academic year covers this day)'}.
              </Td>
            </tr>
          )}
        </tbody>
      </Table>

      {canMark && summary.workingDay && unmarked.length > 0 && (
        <div className="mt-6 max-w-xl rounded-lg border p-4">
          <h2 className="mb-1 font-medium">Mark all present</h2>
          <p className="mb-3 text-sm text-muted-foreground">
            For sections where everyone came: marks every student Present
            {summary.markingMode === 'PERIOD' ? ' for period 1' : ''}. Change single students
            afterwards in the register.
          </p>
          <ActionForm
            action={bulkMark}
            submitLabel="Mark all present"
            confirmMessage={`Mark every student of the chosen sections Present on ${summary.date}?`}
          >
            <input type="hidden" name="date" value={summary.date} />
            <input type="hidden" name="status" value="PRESENT" />
            {summary.markingMode === 'PERIOD' && <input type="hidden" name="period" value="1" />}
            <div className="flex flex-col gap-2">
              {unmarked.map((row) => (
                <Checkbox
                  key={row.section.id}
                  name="classIds"
                  value={row.section.id}
                  label={`${row.section.name} (${row.students} students)`}
                  defaultChecked
                />
              ))}
            </div>
          </ActionForm>
        </div>
      )}
    </>
  );
}
