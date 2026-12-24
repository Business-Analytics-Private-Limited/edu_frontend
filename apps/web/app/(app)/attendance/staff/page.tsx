/**
 * /attendance/staff?branchId=&date= : a branch's staff on one day (backend ADR-0039): who checked
 * in and out, by hand or on a device, and their status. A branch admin can mark or correct staff
 * ("attendance.staff.mark"; a past day needs a reason). Needs "attendance.staff.view".
 */
import {
  ActionForm,
  Badge,
  Button,
  EmptyState,
  Field,
  Input,
  PageHeader,
  Select,
} from '@eduplatform/ui';
import { Users } from 'lucide-react';
import Link from 'next/link';
import { api } from '../../../../lib/api';
import { getToday } from '../../../../lib/organization';
import { branchesWith, can, canAt, getMe } from '../../../../lib/me';
import { branchName } from '../../../../lib/places';
import type { Branch, StaffDay } from '../../../../lib/types';
import { saveStaffDay } from '../actions';
import { SOURCE_LABEL, STATUS_LABEL, STATUS_VARIANT, STATUSES } from '../labels';
import { shiftDay } from '../../../../lib/dates';

export default async function StaffAttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ branchId?: string; date?: string }>;
}) {
  const params = await searchParams;
  const me = await getMe();
  const reach = branchesWith(me, 'attendance.staff.view');
  const branches = (can(me, 'platform.branch.view') ? await api<Branch[]>('/branches') : []).filter(
    (b) => reach === 'all' || reach.includes(b.id),
  );
  const branch = branches.find((b) => b.id === params.branchId) ?? branches[0];
  if (!branch) {
    return (
      <>
        <PageHeader title="Staff attendance" />
        <EmptyState
          icon={<Users />}
          title="No branch"
          description="Your roles do not include staff attendance."
        />
      </>
    );
  }
  const date = params.date ?? (await getToday());
  const day = await api<StaffDay>(
    `/attendance/staff?${new URLSearchParams({ branchId: branch.id, date })}`,
  );
  const canMark = canAt(me, 'attendance.staff.mark', { branchId: branch.id }) && day.workingDay;
  const link = (d: string) =>
    `/attendance/staff?${new URLSearchParams({ branchId: branch.id, date: d })}`;
  const checkedIn = day.staff.filter((s) => s.status).length;

  return (
    <>
      <PageHeader
        title="Staff attendance"
        description={`${day.branch.name} · ${day.date === day.today ? 'today' : day.date} · ${checkedIn} of ${day.staff.length} marked`}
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
          <Input id="date" name="date" type="date" defaultValue={day.date} max={day.today} />
        </Field>
        <Button type="submit" variant="outline">
          Show
        </Button>
        <Link href={link(shiftDay(day.date, -1))} className="text-sm text-primary hover:underline">
          ← Previous day
        </Link>
        {day.date < day.today && (
          <Link href={link(shiftDay(day.date, 1))} className="text-sm text-primary hover:underline">
            Next day →
          </Link>
        )}
      </form>
      {!day.workingDay && (
        <p className="mb-4 rounded-md border bg-muted px-4 py-3 text-sm">
          Not a working day: {day.reason}
        </p>
      )}

      {canMark ? (
        <ActionForm
          action={saveStaffDay.bind(null, branch.id, day.date)}
          submitLabel="Save staff attendance"
        >
          <StaffTable day={day} editable />
          {day.date < day.today && (
            <Field
              label="Reason for changes"
              htmlFor="reason"
              hint="Needed when you change a past day"
            >
              <Input id="reason" name="reason" placeholder="e.g. From the staff register" />
            </Field>
          )}
        </ActionForm>
      ) : (
        <StaffTable day={day} editable={false} />
      )}
    </>
  );
}

function StaffTable({ day, editable }: { day: StaffDay; editable: boolean }) {
  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full min-w-[36rem] text-sm">
        <thead className="bg-muted/60 text-left text-xs text-muted-foreground">
          <tr>
            <th className="px-3 py-2">Name</th>
            <th className="px-3 py-2">Status</th>
            <th className="px-3 py-2">In</th>
            <th className="px-3 py-2">Out</th>
            <th className="px-3 py-2">Remark</th>
          </tr>
        </thead>
        <tbody>
          {day.staff.map((s) => (
            <tr key={s.userId} className="border-t">
              <td className="px-3 py-2">
                <div className="font-medium">{s.name}</div>
                <div className="text-xs text-muted-foreground">{s.roles.join(', ')}</div>
              </td>
              <td className="px-3 py-2">
                {editable ? (
                  <Select
                    name={`status_${s.userId}`}
                    defaultValue={s.status ?? ''}
                    className="w-full sm:w-32"
                    aria-label={`Status of ${s.name}`}
                  >
                    <option value="">Not marked</option>
                    {STATUSES.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </Select>
                ) : s.status ? (
                  <Badge variant={STATUS_VARIANT[s.status]}>{STATUS_LABEL[s.status]}</Badge>
                ) : (
                  <span className="text-muted-foreground">Not marked</span>
                )}
                {s.source && s.source !== 'MANUAL' && (
                  <div className="mt-1 text-xs text-muted-foreground">{SOURCE_LABEL[s.source]}</div>
                )}
              </td>
              <td className="px-3 py-2">
                {editable ? (
                  <Input
                    name={`in_${s.userId}`}
                    type="time"
                    defaultValue={s.checkIn ?? ''}
                    className="w-28"
                    aria-label={`In time of ${s.name}`}
                  />
                ) : (
                  (s.checkIn ?? '—')
                )}
              </td>
              <td className="px-3 py-2">
                {editable ? (
                  <Input
                    name={`out_${s.userId}`}
                    type="time"
                    defaultValue={s.checkOut ?? ''}
                    className="w-28"
                    aria-label={`Out time of ${s.name}`}
                  />
                ) : (
                  (s.checkOut ?? '—')
                )}
              </td>
              <td className="px-3 py-2">
                {editable ? (
                  <Input
                    name={`remark_${s.userId}`}
                    defaultValue={s.remark ?? ''}
                    className="w-full sm:w-44"
                    aria-label={`Remark for ${s.name}`}
                  />
                ) : (
                  (s.remark ?? '')
                )}
              </td>
            </tr>
          ))}
          {day.staff.length === 0 && (
            <tr>
              <td colSpan={5} className="px-3 py-8 text-center text-muted-foreground">
                No staff at this branch.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
