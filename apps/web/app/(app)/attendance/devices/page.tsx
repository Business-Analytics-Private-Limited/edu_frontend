/**
 * /attendance/devices?branchId=&state= : a branch's biometric devices (backend ADR-0039):
 *   - devices: add one (its key is shown once), a new key, switch off / on, delete (not once it
 *     has punches); online = seen in the last 30 minutes;
 *   - device users: which number on the device is which student or staff member (punches that
 *     waited for the mapping are processed when it is added);
 *   - punches: the latest raw punches, and the unmapped ones.
 * JSON devices send punches with their key; ZKTeco / eSSL devices push to /iclock by serial number.
 * Needs "attendance.device.view" (".create", ".update", ".delete" to change).
 */
import {
  ActionForm,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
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
import { Fingerprint } from 'lucide-react';
import Link from 'next/link';
import { api } from '../../../../lib/api';
import { branchesWith, can, canAt, getMe } from '../../../../lib/me';
import { branchName } from '../../../../lib/places';
import type {
  AttendanceDevice,
  Branch,
  DeviceUser,
  OrganizationSettings,
  Punch,
  StaffDay,
} from '../../../../lib/types';
import {
  addDevice,
  addDeviceUser,
  deleteDevice,
  newDeviceKey,
  removeDeviceUser,
  setDeviceActive,
} from '../actions';
import { clock, niceDay } from '../labels';

const STATE_LABEL = {
  PROCESSED: 'Counted',
  UNMAPPED: 'Unknown user',
  IGNORED: 'Not counted',
} as const;

export default async function DevicesPage({
  searchParams,
}: {
  searchParams: Promise<{ branchId?: string; state?: string }>;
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
        <PageHeader title="Biometric devices" />
        <EmptyState
          icon={<Fingerprint />}
          title="No branch"
          description="Your roles do not include devices."
        />
      </>
    );
  }
  const place = { branchId: branch.id };
  const state = params.state === 'UNMAPPED' || params.state === 'IGNORED' ? params.state : '';
  const [devices, users, punches, organization] = await Promise.all([
    api<AttendanceDevice[]>(`/attendance/devices?branchId=${branch.id}`),
    api<DeviceUser[]>(`/attendance/device-users?branchId=${branch.id}`),
    api<Punch[]>(
      `/attendance/punches?${new URLSearchParams({ branchId: branch.id, ...(state ? { state } : {}) })}`,
    ),
    api<OrganizationSettings>('/organization/settings'),
  ]);
  const tz = organization.timeZone;
  const canUpdate = canAt(me, 'attendance.device.update', place);
  const staff =
    canUpdate && can(me, 'attendance.staff.view')
      ? (
          await api<StaffDay>(
            `/attendance/staff?branchId=${branch.id}&date=${new Date().toISOString().slice(0, 10)}`,
          )
        ).staff
      : [];

  return (
    <>
      <PageHeader
        title="Biometric devices"
        description={`${branch.name} · fingerprint and face readers`}
      />
      {branches.length > 1 && (
        <form className="mb-4 flex flex-wrap items-end gap-3">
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
          <Button type="submit" variant="outline">
            Show
          </Button>
        </form>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-3 lg:col-span-2">
          {devices.map((d) => (
            <div
              key={d.id}
              className="flex flex-wrap items-start justify-between gap-3 rounded-lg border p-4 text-sm"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2 font-medium">
                  {d.name}
                  {!d.isActive ? (
                    <Badge variant="outline">Switched off</Badge>
                  ) : d.online ? (
                    <Badge variant="success">Online</Badge>
                  ) : (
                    <Badge variant="warning">Not seen recently</Badge>
                  )}
                </div>
                <div className="text-muted-foreground">
                  {d.kind === 'FACE' ? 'Face' : 'Fingerprint'} ·{' '}
                  {d.protocol === 'ICLOCK' ? 'ZKTeco / eSSL (iclock)' : 'Device API with a key'} ·
                  serial {d.serialNo}
                </div>
                <div className="text-xs text-muted-foreground">
                  Last seen:{' '}
                  {d.lastSeenAt ? `${niceDay(d.lastSeenAt)} ${clock(d.lastSeenAt, tz)}` : 'never'}
                </div>
              </div>
              {canUpdate && (
                <div className="flex flex-wrap gap-2">
                  {d.protocol === 'JSON' && (
                    <ActionForm
                      action={newDeviceKey.bind(null, d.id, d.name)}
                      submitLabel="New key"
                      submitSize="sm"
                      submitVariant="outline"
                      confirmMessage={`Make a new key for ${d.name}? The old key stops working at once.`}
                    />
                  )}
                  <ActionForm
                    action={setDeviceActive.bind(null, d.id, !d.isActive)}
                    submitLabel={d.isActive ? 'Switch off' : 'Switch on'}
                    submitSize="sm"
                    submitVariant="ghost"
                  />
                  {canAt(me, 'attendance.device.delete', place) && (
                    <ActionForm
                      action={deleteDevice.bind(null, d.id, d.name)}
                      submitLabel="Delete"
                      submitSize="sm"
                      submitVariant="destructive"
                      confirmMessage={`Delete ${d.name}? (A device with punches can only be switched off.)`}
                    />
                  )}
                </div>
              )}
            </div>
          ))}
          {devices.length === 0 && (
            <p className="rounded-lg border p-8 text-center text-sm text-muted-foreground">
              No devices at this branch yet.
            </p>
          )}
        </div>

        {canAt(me, 'attendance.device.create', place) && (
          <Card className="h-fit">
            <CardHeader>
              <CardTitle>Add a device</CardTitle>
            </CardHeader>
            <CardContent>
              <ActionForm action={addDevice} submitLabel="Add device" resetOnSuccess>
                <input type="hidden" name="branchId" value={branch.id} />
                <Field label="Name" htmlFor="name">
                  <Input id="name" name="name" required placeholder="e.g. Main gate" />
                </Field>
                <Field label="Serial number" htmlFor="serialNo" hint="As printed on the device">
                  <Input id="serialNo" name="serialNo" required pattern="[A-Za-z0-9_\-]{3,40}" />
                </Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Reads" htmlFor="kind">
                    <Select id="kind" name="kind" className="w-full">
                      <option value="FINGERPRINT">Fingerprint</option>
                      <option value="FACE">Face</option>
                    </Select>
                  </Field>
                  <Field label="Connects with" htmlFor="protocol">
                    <Select id="protocol" name="protocol" className="w-full">
                      <option value="JSON">Device API (key)</option>
                      <option value="ICLOCK">ZKTeco / eSSL</option>
                    </Select>
                  </Field>
                </div>
              </ActionForm>
            </CardContent>
          </Card>
        )}
      </div>

      <h2 className="mb-3 mt-8 font-medium">Device users</h2>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Table className="min-w-0">
            <TableHead>
              <tr>
                <Th>On the device</Th>
                <Th>Person</Th>
                <Th />
              </tr>
            </TableHead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <Td className="font-mono">{u.deviceUserId}</Td>
                  <Td>
                    {u.personName}{' '}
                    <span className="text-xs text-muted-foreground">
                      ({u.person === 'STAFF' ? 'staff' : 'student'})
                    </span>
                  </Td>
                  <Td className="text-right">
                    {canUpdate && (
                      <ActionForm
                        action={removeDeviceUser.bind(null, u.id, u.deviceUserId)}
                        submitLabel="Remove"
                        submitSize="sm"
                        submitVariant="ghost"
                        confirmMessage={`Remove the mapping of ${u.deviceUserId}?`}
                      />
                    )}
                  </Td>
                </tr>
              ))}
              {users.length === 0 && (
                <tr>
                  <Td colSpan={3} className="py-6 text-center text-muted-foreground">
                    Nobody is mapped yet.
                  </Td>
                </tr>
              )}
            </tbody>
          </Table>
        </div>
        {canUpdate && (
          <Card className="h-fit">
            <CardHeader>
              <CardTitle>Map a device user</CardTitle>
            </CardHeader>
            <CardContent>
              <ActionForm
                action={addDeviceUser.bind(null, branch.id)}
                submitLabel="Map"
                resetOnSuccess
              >
                <Field label="Number on the device" htmlFor="deviceUserId">
                  <Input
                    id="deviceUserId"
                    name="deviceUserId"
                    required
                    pattern="[A-Za-z0-9_\-]{1,30}"
                    placeholder="e.g. 1042"
                  />
                </Field>
                <Field label="Who" htmlFor="person">
                  <Select id="person" name="person" className="w-full">
                    <option value="STUDENT">A student (type the admission number)</option>
                    <option value="STAFF">A staff member (choose below)</option>
                  </Select>
                </Field>
                <Field label="Admission number (student)" htmlFor="admissionNo">
                  <Input id="admissionNo" name="admissionNo" placeholder="e.g. SV001" />
                </Field>
                {staff.length > 0 && (
                  <Field label="Staff member" htmlFor="userId">
                    <Select id="userId" name="userId" className="w-full">
                      {staff.map((s) => (
                        <option key={s.userId} value={s.userId}>
                          {s.name}
                        </option>
                      ))}
                    </Select>
                  </Field>
                )}
              </ActionForm>
            </CardContent>
          </Card>
        )}
      </div>

      <div className="mb-3 mt-8 flex flex-wrap items-center gap-3">
        <h2 className="font-medium">Latest punches</h2>
        {(['', 'UNMAPPED', 'IGNORED'] as const).map((s) => (
          <Link
            key={s}
            href={`/attendance/devices?${new URLSearchParams({ branchId: branch.id, ...(s ? { state: s } : {}) })}`}
            className={`rounded-md border px-2 py-1 text-xs ${state === s ? 'border-primary bg-primary text-primary-foreground' : 'hover:bg-accent'}`}
          >
            {s ? STATE_LABEL[s] : 'All'}
          </Link>
        ))}
      </div>
      <Table className="min-w-0">
        <TableHead>
          <tr>
            <Th>Time</Th>
            <Th>Device</Th>
            <Th>User</Th>
            <Th>Result</Th>
          </tr>
        </TableHead>
        <tbody>
          {punches.map((p) => (
            <tr key={p.id}>
              <Td>
                {niceDay(p.punchedAt)} {clock(p.punchedAt, tz)}
              </Td>
              <Td>{p.deviceName}</Td>
              <Td className="font-mono">{p.deviceUserId}</Td>
              <Td>
                <Badge
                  variant={
                    p.state === 'PROCESSED'
                      ? 'success'
                      : p.state === 'UNMAPPED'
                        ? 'warning'
                        : 'outline'
                  }
                >
                  {STATE_LABEL[p.state]}
                </Badge>
                {p.note && <div className="text-xs text-muted-foreground">{p.note}</div>}
              </Td>
            </tr>
          ))}
          {punches.length === 0 && (
            <tr>
              <Td colSpan={4} className="py-6 text-center text-muted-foreground">
                No punches.
              </Td>
            </tr>
          )}
        </tbody>
      </Table>
    </>
  );
}
