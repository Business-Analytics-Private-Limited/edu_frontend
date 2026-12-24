/**
 * /attendance/alerts?branchId= : low-attendance alerts (backend ADR-0039). Students under the
 * threshold over the last 30 days get one alert per channel per month. "In the app" alerts show
 * in the portal; SMS and email are recorded ("Not delivered yet") until providers are chosen.
 * "Check now" runs the check at once (it also runs every hour when switched on on the server).
 * Needs "attendance.alert.view" (".update" to check now).
 */
import {
  ActionForm,
  Badge,
  Button,
  EmptyState,
  Field,
  PageHeader,
  Select,
  Table,
  TableHead,
  Td,
  Th,
} from '@eduplatform/ui';
import { BellRing } from 'lucide-react';
import { api } from '../../../../lib/api';
import { getTimeZone } from '../../../../lib/organization';
import { branchesWith, can, canAt, getMe } from '../../../../lib/me';
import type { AttendanceAlert, AttendanceSettings, Branch } from '../../../../lib/types';
import { runAlerts } from '../actions';
import { CHANNEL_LABEL } from '../labels';
import { dayOf } from '../../../../lib/dates';

const STATUS = {
  SENT: { label: 'Shown in the app', variant: 'success' },
  LOGGED: { label: 'Not delivered yet (no provider)', variant: 'outline' },
  FAILED: { label: 'No phone / email', variant: 'destructive' },
} as const;

export default async function AlertsPage({
  searchParams,
}: {
  searchParams: Promise<{ branchId?: string }>;
}) {
  const params = await searchParams;
  const me = await getMe();
  const timeZone = await getTimeZone();
  const reach = branchesWith(me, 'attendance.alert.view');
  const branches = (can(me, 'platform.branch.view') ? await api<Branch[]>('/branches') : []).filter(
    (b) => reach === 'all' || reach.includes(b.id),
  );
  if (branches.length === 0) {
    return (
      <>
        <PageHeader title="Attendance alerts" />
        <EmptyState
          icon={<BellRing />}
          title="No branch"
          description="Your roles do not include alerts."
        />
      </>
    );
  }
  const branchId = params.branchId ?? (reach === 'all' ? '' : branches[0].id);
  const [alerts, settings] = await Promise.all([
    api<AttendanceAlert[]>(`/attendance/alerts${branchId ? `?branchId=${branchId}` : ''}`),
    api<AttendanceSettings>(`/attendance/settings${branchId ? `?branchId=${branchId}` : ''}`),
  ]);
  const names = new Map(branches.map((b) => [b.id, b.name]));
  const canRun = canAt(me, 'attendance.alert.update', { branchId: branchId || null });

  return (
    <>
      <PageHeader
        title="Attendance alerts"
        description={`Under ${settings.effective.threshold}% over the last 30 days · ${settings.effective.alertChannels.map((c) => CHANNEL_LABEL[c]).join(', ')}`}
        actions={
          canRun && (
            <ActionForm
              action={runAlerts.bind(null, branchId || null)}
              submitLabel="Check now"
              submitVariant="outline"
            />
          )
        }
      />
      {branches.length > 1 && (
        <form className="mb-4 flex flex-wrap items-end gap-3">
          <Field label="Branch" htmlFor="branchId">
            <Select
              id="branchId"
              name="branchId"
              defaultValue={branchId}
              className="w-full sm:w-56"
            >
              {reach === 'all' && <option value="">Every branch</option>}
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </Select>
          </Field>
          <Button type="submit" variant="outline">
            Show
          </Button>
        </form>
      )}
      <Table>
        <TableHead>
          <tr>
            <Th>Student</Th>
            <Th>Attendance</Th>
            <Th>How</Th>
            <Th>To</Th>
            <Th>Result</Th>
            <Th>When</Th>
          </tr>
        </TableHead>
        <tbody>
          {alerts.map((a) => (
            <tr key={a.id}>
              <Td>
                <span className="font-medium">{a.studentName}</span>
                <div className="text-xs text-muted-foreground">{names.get(a.branchId) ?? ''}</div>
              </Td>
              <Td>
                <Badge variant="destructive">{a.percentage}%</Badge>
                <span className="ml-1 text-xs text-muted-foreground">under {a.threshold}%</span>
              </Td>
              <Td>{CHANNEL_LABEL[a.channel]}</Td>
              <Td className="font-mono text-xs">{a.recipient ?? '—'}</Td>
              <Td>
                <Badge variant={STATUS[a.status].variant}>{STATUS[a.status].label}</Badge>
              </Td>
              <Td>{dayOf(a.createdAt, timeZone)}</Td>
            </tr>
          ))}
          {alerts.length === 0 && (
            <tr>
              <Td colSpan={6} className="py-8 text-center text-muted-foreground">
                No alerts yet.
              </Td>
            </tr>
          )}
        </tbody>
      </Table>
    </>
  );
}
