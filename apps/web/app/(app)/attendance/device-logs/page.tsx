/**
 * /attendance/device-logs?branchId= : dedicated Device Logs module.
 *
 * Shows the branch selector and the devices in that branch. Clicking any device card opens
 * a slide-over preview Drawer with its punch logs and a top-right Refresh button.
 */
import { Button, EmptyState, Field, PageHeader, Select } from '@eduplatform/ui';
import { ClipboardList } from 'lucide-react';
import Link from 'next/link';
import { api } from '../../../../lib/api';
import { branchesWith, can, getMe } from '../../../../lib/me';
import { branchName } from '../../../../lib/places';
import type { AttendanceDevice, Branch, OrganizationSettings, Punch } from '../../../../lib/types';
import { DevicesAutoRefresh } from '../devices/auto-refresh';
import { DeviceLogsPreview } from './device-logs-preview';

export default async function DeviceLogsPage({
  searchParams,
}: {
  searchParams: Promise<{ branchId?: string }>;
}) {
  const params = await searchParams;
  const me = await getMe();
  const reach = branchesWith(me, 'attendance.device.view');
  const branches = (can(me, 'platform.branch.view') ? await api<Branch[]>('/branches') : []).filter(
    (b) => reach === 'all' || reach.includes(b.id),
  );
  const branch = branches.find((b) => b.id === params.branchId) ?? branches[0];
  if (!branch) {
    return (
      <>
        <PageHeader title="Device logs" />
        <EmptyState
          icon={<ClipboardList />}
          title="No branch"
          description="Your roles do not include device logs."
        />
      </>
    );
  }

  const [devices, punches, archiveInfo, organization, logsStatus] = await Promise.all([
    api<AttendanceDevice[]>(`/attendance/devices?branchId=${branch.id}`),
    api<Punch[]>(`/attendance/punches?branchId=${branch.id}`),
    api<{ days: string[]; minDate?: string; lastWorkingDay?: string }>(
      `/attendance/punches/archive-days?branchId=${branch.id}`,
    ).catch(() => ({ days: [], minDate: undefined, lastWorkingDay: undefined })),
    api<OrganizationSettings>('/organization/settings'),
    api<{ version: number; lastUpdatedAt?: string }>(
      `/attendance/devices/logs-status?branchId=${branch.id}`,
    ).catch(() => ({
      version: 0,
      lastUpdatedAt: undefined,
    })),
  ]);

  const tz = organization.timeZone;
  const hasPull = devices.some((d) => d.syncMode === 'PULL' && d.isActive);

  return (
    <>
      <PageHeader
        title="Device logs"
        description={`${branch.name} · click a device to preview today's punch logs`}
        actions={
          <Button asChild variant="outline" size="sm">
            <Link href={`/attendance/devices?branchId=${branch.id}`}>Manage devices</Link>
          </Button>
        }
      />

      <DevicesAutoRefresh
        enabled={hasPull}
        branchId={branch.id}
        initialVersion={logsStatus.version}
      />

      <form className="mb-6 flex flex-wrap items-end gap-3">
        <Field label="Branch" htmlFor="branchId">
          <Select id="branchId" name="branchId" defaultValue={branch.id} className="w-full sm:w-56">
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {branchName(b)}
              </option>
            ))}
          </Select>
        </Field>
        <Button type="submit" variant="outline">
          Show
        </Button>
      </form>

      <DeviceLogsPreview
        devices={devices}
        initialPunches={punches}
        minDate={archiveInfo.minDate}
        branchId={branch.id}
        branchName={branch.name}
        timeZone={tz}
      />
    </>
  );
}
