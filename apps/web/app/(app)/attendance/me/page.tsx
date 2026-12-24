/**
 * /attendance/me : a staff member's own attendance (backend ADR-0039):
 *   - "Check in" when you arrive and "Check out" when you leave; the branch's staff shift decides
 *     whether it counts as Present, Late or Half day;
 *   - ask for leave, and see your requests and their answers (you may cancel a waiting one).
 * Needs "attendance.staff.self" (check in) and "attendance.leave.request" (leave).
 */
import {
  ActionForm,
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Checkbox,
  EmptyState,
  Field,
  Input,
  PageHeader,
  Select,
  Textarea,
} from '@eduplatform/ui';
import { UserCheck } from 'lucide-react';
import { api } from '../../../../lib/api';
import { can, getMe } from '../../../../lib/me';
import type { LeaveRequest, MyStaffAttendance, OrganizationSettings } from '../../../../lib/types';
import { checkIn, checkOut, decideLeave, requestLeave } from '../actions';
import { dayRange, LEAVE_LABEL, LEAVE_VARIANT, STATUS_LABEL, STATUS_VARIANT } from '../labels';
import { clock } from '../../../../lib/dates';

export default async function MyAttendancePage() {
  const me = await getMe();
  if (!can(me, 'attendance.staff.self')) {
    return (
      <>
        <PageHeader title="My attendance" />
        <EmptyState
          icon={<UserCheck />}
          title="Not for your role"
          description="Your roles do not include checking in."
        />
      </>
    );
  }
  const [mine, leave, organization] = await Promise.all([
    api<MyStaffAttendance>('/attendance/staff/me'),
    can(me, 'attendance.leave.request')
      ? api<LeaveRequest[]>('/attendance/leave-requests?mine=true')
      : [],
    api<OrganizationSettings>('/organization/settings'),
  ]);
  const tz = organization.timeZone;
  const record = mine.record;
  const ownLeave = leave.filter((l) => l.person === 'STAFF');

  return (
    <>
      <PageHeader title="My attendance" description={`Today, ${mine.today}`} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Today</CardTitle>
            <CardDescription>
              {record
                ? `In at ${clock(record.checkIn, tz)}${record.checkOut ? `, out at ${clock(record.checkOut, tz)}` : ''}`
                : 'You have not checked in yet.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {record && (
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={STATUS_VARIANT[record.status]}>{STATUS_LABEL[record.status]}</Badge>
                {record.remark && (
                  <span className="text-sm text-muted-foreground">{record.remark}</span>
                )}
              </div>
            )}
            {!record && (
              <ActionForm action={checkIn} submitLabel="Check in">
                {mine.branches.length > 1 && (
                  <Field label="Branch" htmlFor="branchId">
                    <Select id="branchId" name="branchId" className="w-full sm:w-56" required>
                      {mine.branches.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </Select>
                  </Field>
                )}
              </ActionForm>
            )}
            {record?.checkIn && !record.checkOut && (
              <ActionForm action={checkOut} submitLabel="Check out" submitVariant="outline" />
            )}
          </CardContent>
        </Card>

        {can(me, 'attendance.leave.request') && (
          <Card>
            <CardHeader>
              <CardTitle>Ask for leave</CardTitle>
              <CardDescription>Your branch admin or principal answers it.</CardDescription>
            </CardHeader>
            <CardContent>
              <ActionForm action={requestLeave} submitLabel="Send request" resetOnSuccess>
                <input type="hidden" name="person" value="STAFF" />
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="From" htmlFor="fromDate">
                    <Input id="fromDate" name="fromDate" type="date" min={mine.today} required />
                  </Field>
                  <Field label="To" htmlFor="toDate" hint="Leave empty for one day">
                    <Input id="toDate" name="toDate" type="date" min={mine.today} />
                  </Field>
                </div>
                <Checkbox name="halfDay" label="Half a day" />
                <Field label="Reason" htmlFor="reason">
                  <Textarea id="reason" name="reason" minLength={3} maxLength={300} required />
                </Field>
              </ActionForm>
            </CardContent>
          </Card>
        )}
      </div>

      {ownLeave.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-3 font-medium">My leave requests</h2>
          <ul className="flex flex-col gap-2">
            {ownLeave.map((l) => (
              <li
                key={l.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 text-sm"
              >
                <div>
                  <div className="font-medium">
                    {dayRange(l.fromDate, l.toDate)}
                    {l.halfDay ? ' (half day)' : ''}
                  </div>
                  <div className="text-muted-foreground">{l.reason}</div>
                  {l.decidedByName && (
                    <div className="text-xs text-muted-foreground">
                      {LEAVE_LABEL[l.status]} by {l.decidedByName}
                      {l.decisionNote ? `: ${l.decisionNote}` : ''}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={LEAVE_VARIANT[l.status]}>{LEAVE_LABEL[l.status]}</Badge>
                  {l.canCancel && (
                    <ActionForm
                      action={decideLeave.bind(null, l.id, 'cancel')}
                      submitLabel="Cancel"
                      submitVariant="ghost"
                      submitSize="sm"
                      confirmMessage="Cancel this leave request?"
                    />
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
