/**
 * /attendance/leave?status=&branchId= : leave requests of staff, and of students (sent by parents
 * and students from the portal, or entered from a letter). An approver at the branch approves or
 * rejects; approving marks the passed working days On leave (backend ADR-0039). Everyone sees
 * their own requests; "attendance.leave.view" / ".approve" show a branch's.
 */
import {
  ActionForm,
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Field,
  Input,
  PageHeader,
  Select,
  Textarea,
} from '@eduplatform/ui';
import Link from 'next/link';
import { api } from '../../../../lib/api';
import { getTimeZone } from '../../../../lib/organization';
import { branchesWith, can, getMe } from '../../../../lib/me';
import type { Branch, LeaveRequest, LeaveStatus } from '../../../../lib/types';
import { decideLeave, requestLeave } from '../actions';
import { dayRange, LEAVE_LABEL, LEAVE_VARIANT } from '../labels';
import { dayOf } from '../../../../lib/dates';

const TABS: { value: LeaveStatus | ''; label: string }[] = [
  { value: 'PENDING', label: 'Waiting' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: '', label: 'All' },
];

export default async function LeavePage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; branchId?: string }>;
}) {
  const params = await searchParams;
  const me = await getMe();
  const timeZone = await getTimeZone();
  const status = (params.status ?? 'PENDING') as LeaveStatus | '';
  const reach = branchesWith(me, 'attendance.leave.view');
  const [requests, branches] = await Promise.all([
    api<LeaveRequest[]>(
      `/attendance/leave-requests?${new URLSearchParams({ ...(status ? { status } : {}), ...(params.branchId ? { branchId: params.branchId } : {}) })}`,
    ),
    can(me, 'platform.branch.view') ? api<Branch[]>('/branches') : [],
  ]);
  const names = new Map(branches.map((b) => [b.id, b.name]));
  const visibleBranches = branches.filter((b) => reach === 'all' || reach.includes(b.id));

  return (
    <>
      <PageHeader
        title="Leave requests"
        description="Staff and students. Approved days count as On leave."
      />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {TABS.map((t) => (
          <Link
            key={t.label}
            href={`/attendance/leave?${new URLSearchParams({ status: t.value, ...(params.branchId ? { branchId: params.branchId } : {}) })}`}
            className={`rounded-md border px-3 py-1.5 text-sm ${status === t.value ? 'border-primary bg-primary text-primary-foreground' : 'hover:bg-accent'}`}
          >
            {t.label}
          </Link>
        ))}
        {visibleBranches.length > 1 && (
          <form className="ml-auto flex items-center gap-2">
            <input type="hidden" name="status" value={status} />
            <Select
              name="branchId"
              defaultValue={params.branchId ?? ''}
              className="w-full sm:w-44"
              aria-label="Branch"
            >
              <option value="">Every branch</option>
              {visibleBranches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </Select>
            <button type="submit" className="text-sm text-primary hover:underline">
              Show
            </button>
          </form>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <ul className="min-w-0 flex flex-col gap-3 lg:col-span-2">
          {requests.map((l) => (
            <li key={l.id} className="rounded-lg border p-4 text-sm">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="font-medium">
                    {l.personName}{' '}
                    <span className="font-normal text-muted-foreground">
                      · {l.person === 'STAFF' ? 'staff' : 'student'} · {names.get(l.branchId) ?? ''}
                    </span>
                  </div>
                  <div>
                    {dayRange(l.fromDate, l.toDate)}
                    {l.halfDay ? ' (half day)' : ''}
                  </div>
                  <div className="text-muted-foreground">“{l.reason}”</div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    Asked by {l.requestedByName} on {dayOf(l.createdAt, timeZone)}
                    {l.decidedByName &&
                      ` · ${LEAVE_LABEL[l.status].toLowerCase()} by ${l.decidedByName}${l.decisionNote ? `: ${l.decisionNote}` : ''}`}
                  </div>
                </div>
                <Badge variant={LEAVE_VARIANT[l.status]}>{LEAVE_LABEL[l.status]}</Badge>
              </div>
              {l.canDecide && (
                <div className="mt-3 flex flex-wrap items-end gap-2">
                  <ActionForm
                    action={decideLeave.bind(null, l.id, 'approve')}
                    submitLabel="Approve"
                    submitSize="sm"
                    className="flex-row flex-wrap items-end"
                  >
                    <Input
                      name="note"
                      placeholder="Note (optional)"
                      className="w-full sm:w-48"
                      aria-label="Note"
                    />
                  </ActionForm>
                  <ActionForm
                    action={decideLeave.bind(null, l.id, 'reject')}
                    submitLabel="Reject"
                    submitSize="sm"
                    submitVariant="outline"
                    confirmMessage={`Reject ${l.personName}'s leave request?`}
                  />
                </div>
              )}
              {l.canCancel && (
                <div className="mt-3">
                  <ActionForm
                    action={decideLeave.bind(null, l.id, 'cancel')}
                    submitLabel="Cancel request"
                    submitSize="sm"
                    submitVariant="ghost"
                    confirmMessage="Cancel this leave request?"
                  />
                </div>
              )}
            </li>
          ))}
          {requests.length === 0 && (
            <li className="rounded-lg border p-8 text-center text-sm text-muted-foreground">
              No requests here.
            </li>
          )}
        </ul>

        {can(me, 'attendance.record.mark') && (
          <Card className="h-fit">
            <CardHeader>
              <CardTitle>A student’s leave letter</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="mb-3 text-sm text-muted-foreground">
                Enter a letter from a parent. Parents can also ask from the portal.
              </p>
              <ActionForm action={requestLeave} submitLabel="Send for approval" resetOnSuccess>
                <input type="hidden" name="person" value="STUDENT" />
                <Field label="Admission number" htmlFor="admissionNo">
                  <Input id="admissionNo" name="admissionNo" required placeholder="e.g. SV001" />
                </Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="From" htmlFor="fromDate">
                    <Input id="fromDate" name="fromDate" type="date" required />
                  </Field>
                  <Field label="To" htmlFor="toDate">
                    <Input id="toDate" name="toDate" type="date" />
                  </Field>
                </div>
                <Field label="Reason" htmlFor="reason">
                  <Textarea id="reason" name="reason" minLength={3} required />
                </Field>
              </ActionForm>
            </CardContent>
          </Card>
        )}
      </div>
    </>
  );
}
