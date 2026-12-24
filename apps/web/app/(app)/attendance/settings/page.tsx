/**
 * /attendance/settings?branchId= : the rules of attendance (backend ADR-0039).
 *   - For the organization: marking once a day or every period, lock after N days, the
 *     low-attendance threshold, how alerts go out, which mark wins (teacher or device), the time
 *     zone. Needs "attendance.policy.update" for the whole organization.
 *   - For a branch: any of these may differ from the organization ("Same as the organization"
 *     keeps it in line), plus its own periods, working-day exceptions (an extra working Saturday,
 *     a sports day) and shifts (start, end, grace, half day, early leave) that turn device punches
 *     into Present / Late / Half day. Needs "attendance.policy.update" / "attendance.calendar.update"
 *     at the branch.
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
  Table,
  TableHead,
  Td,
  Th,
} from '@eduplatform/ui';
import { Settings } from 'lucide-react';
import Link from 'next/link';
import { api } from '../../../../lib/api';
import { branchesWith, can, canAt, getMe } from '../../../../lib/me';
import type {
  AttendanceCalendar,
  AttendancePeriod,
  AttendanceSettings,
  AttendanceShift,
  Branch,
} from '../../../../lib/types';
import {
  addPeriod,
  addShift,
  deletePeriod,
  deleteShift,
  deleteWorkingDay,
  saveAttendanceRules,
  setWorkingDay,
} from '../actions';
import {
  CHANNEL_LABEL,
  MERGE_LABEL,
  MODE_LABEL,
  niceDay,
  shiftDay,
  SLOT_TYPES,
  WEEKDAYS,
} from '../labels';

export default async function AttendanceSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ branchId?: string }>;
}) {
  const params = await searchParams;
  const me = await getMe();
  const orgWide = canAt(me, 'attendance.policy.update', {});
  const reach = [
    branchesWith(me, 'attendance.policy.update'),
    branchesWith(me, 'attendance.calendar.update'),
  ];
  const branches = (can(me, 'platform.branch.view') ? await api<Branch[]>('/branches') : []).filter(
    (b) => reach.some((r) => r === 'all' || r.includes(b.id)),
  );
  if (!orgWide && branches.length === 0) {
    return (
      <>
        <PageHeader
          back={{ href: '/attendance', label: 'Back to attendance' }}
          title="Attendance settings"
        />
        <EmptyState
          icon={<Settings />}
          title="Nothing to set"
          description="Your roles do not include attendance settings."
        />
      </>
    );
  }
  const branch =
    branches.find((b) => b.id === params.branchId) ?? (orgWide ? undefined : branches[0]);
  const settings = await api<AttendanceSettings>(
    `/attendance/settings${branch ? `?branchId=${branch.id}` : ''}`,
  );
  const tabs = [
    ...(orgWide ? [{ id: '', name: 'Whole organization' }] : []),
    ...branches.map((b) => ({ id: b.id, name: b.name })),
  ];

  return (
    <>
      <PageHeader
        back={{ href: '/attendance', label: 'Back to attendance' }}
        title="Attendance settings"
        description={
          branch
            ? `${branch.name}: what differs from the organization`
            : 'The defaults for every branch'
        }
      />
      <nav className="mb-6 flex flex-wrap gap-2" aria-label="Branches">
        {tabs.map((t) => (
          <Link
            key={t.id || 'org'}
            href={t.id ? `/attendance/settings?branchId=${t.id}` : '/attendance/settings'}
            className={`rounded-md border px-3 py-1.5 text-sm ${(branch?.id ?? '') === t.id ? 'border-primary bg-primary text-primary-foreground' : 'hover:bg-accent'}`}
          >
            {t.name}
          </Link>
        ))}
      </nav>

      <div className="grid gap-6 lg:grid-cols-2">
        <RulesCard
          settings={settings}
          branchId={branch?.id ?? null}
          editable={canAt(me, 'attendance.policy.update', { branchId: branch?.id ?? null })}
        />
        {branch && (
          <BranchSetup
            branch={branch}
            settings={settings}
            editable={canAt(me, 'attendance.calendar.update', { branchId: branch.id })}
          />
        )}
      </div>
    </>
  );
}

/** The rules form: for the organization (plain values) or a branch ("Same as the organization"). */
function RulesCard({
  settings,
  branchId,
  editable,
}: {
  settings: AttendanceSettings;
  branchId: string | null;
  editable: boolean;
}) {
  const own = settings.own;
  const eff = settings.effective;
  const inherit = (value: unknown) =>
    branchId && (value === null || value === undefined) ? 'inherit' : String(value ?? '');
  const same = (text: string) => `Same as the organization (${text})`;
  return (
    <Card className="lg:row-span-3 h-fit">
      <CardHeader>
        <CardTitle>Rules</CardTitle>
        <CardDescription>
          {branchId
            ? 'Leave “Same as the organization” to follow its rules.'
            : 'Every branch follows these unless it sets its own.'}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ActionForm
          action={saveAttendanceRules.bind(null, branchId)}
          submitLabel="Save rules"
          ownButtons={!editable}
        >
          <Field label="Mark attendance" htmlFor="markingMode">
            <Select
              id="markingMode"
              name="markingMode"
              defaultValue={inherit(own.markingMode) || 'DAILY'}
              className="w-full"
            >
              {branchId && (
                <option value="inherit">{same(MODE_LABEL[eff.markingMode].toLowerCase())}</option>
              )}
              <option value="DAILY">{MODE_LABEL.DAILY}</option>
              <option value="PERIOD">{MODE_LABEL.PERIOD} (set the periods)</option>
            </Select>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Lock after (days)"
              htmlFor="lockDays"
              hint="Older days need a branch admin to change"
            >
              {branchId ? (
                <Select
                  id="lockDays"
                  name="lockDays"
                  defaultValue={inherit(own.lockDays)}
                  className="w-full"
                >
                  <option value="inherit">{same(String(eff.lockDays))}</option>
                  {[0, 1, 2, 3, 5, 7, 10, 15, 30].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </Select>
              ) : (
                <Input
                  id="lockDays"
                  name="lockDays"
                  type="number"
                  min={0}
                  max={365}
                  defaultValue={eff.lockDays}
                  required
                />
              )}
            </Field>
            <Field label="Low attendance under (%)" htmlFor="threshold">
              {branchId ? (
                <Select
                  id="threshold"
                  name="threshold"
                  defaultValue={inherit(own.threshold)}
                  className="w-full"
                >
                  <option value="inherit">{same(`${eff.threshold}%`)}</option>
                  {[60, 65, 70, 75, 80, 85, 90].map((n) => (
                    <option key={n} value={n}>
                      {n}%
                    </option>
                  ))}
                </Select>
              ) : (
                <Input
                  id="threshold"
                  name="threshold"
                  type="number"
                  min={1}
                  max={100}
                  defaultValue={eff.threshold}
                  required
                />
              )}
            </Field>
          </div>
          <Field label="When a teacher and a device both mark a student" htmlFor="mergeRule">
            <Select
              id="mergeRule"
              name="mergeRule"
              defaultValue={inherit(own.mergeRule) || eff.mergeRule}
              className="w-full"
            >
              {branchId && (
                <option value="inherit">
                  {same(eff.mergeRule === 'MANUAL_WINS' ? 'teacher wins' : 'device wins')}
                </option>
              )}
              <option value="MANUAL_WINS">{MERGE_LABEL.MANUAL_WINS}</option>
              <option value="BIOMETRIC_WINS">{MERGE_LABEL.BIOMETRIC_WINS}</option>
            </Select>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Duplicate punch window (mins)"
              htmlFor="duplicateWindowMinutes"
              hint="Punches closer than this count as one"
            >
              {branchId ? (
                <Select
                  id="duplicateWindowMinutes"
                  name="duplicateWindowMinutes"
                  defaultValue={inherit(own.duplicateWindowMinutes ?? null)}
                  className="w-full"
                >
                  <option value="inherit">
                    {same(`${eff.duplicateWindowMinutes ?? 5} min`)}
                  </option>
                  {[0, 1, 2, 5, 10, 15].map((n) => (
                    <option key={n} value={n}>
                      {n} min
                    </option>
                  ))}
                </Select>
              ) : (
                <Input
                  id="duplicateWindowMinutes"
                  name="duplicateWindowMinutes"
                  type="number"
                  min={0}
                  max={60}
                  defaultValue={eff.duplicateWindowMinutes ?? 5}
                />
              )}
            </Field>
            <Field
              label="Biometric on holidays / bandh"
              htmlFor="allowBiometricOnHoliday"
              hint="Mark punched students Present & others Holiday"
            >
              <Select
                id="allowBiometricOnHoliday"
                name="allowBiometricOnHoliday"
                defaultValue={
                  branchId
                    ? own.allowBiometricOnHoliday === null ||
                      own.allowBiometricOnHoliday === undefined
                      ? 'inherit'
                      : String(own.allowBiometricOnHoliday)
                    : String(Boolean(eff.allowBiometricOnHoliday))
                }
                className="w-full"
              >
                {branchId && (
                  <option value="inherit">
                    {same(eff.allowBiometricOnHoliday ? 'allowed' : 'ignored')}
                  </option>
                )}
                <option value="false">Ignore holiday punches</option>
                <option value="true">Allow (Present for punched, Holiday for rest)</option>
              </Select>
            </Field>
          </div>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-medium">Alerts go out</legend>
            {branchId && (
              <Checkbox
                name="ownChannels"
                label="This branch chooses its own"
                defaultChecked={own.alertChannels !== null}
              />
            )}
            {(['APP', 'SMS', 'EMAIL'] as const).map((c) => (
              <Checkbox
                key={c}
                name="alertChannels"
                value={c}
                label={CHANNEL_LABEL[c]}
                defaultChecked={eff.alertChannels.includes(c)}
              />
            ))}
            <p className="text-xs text-muted-foreground">
              SMS and email are recorded until a provider is set up.
            </p>
          </fieldset>
          {branchId ? (
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1 text-sm font-medium">Weekly days off</legend>
              <Checkbox
                name="ownWeeklyOff"
                label="This branch has its own (otherwise Academic → Calendar)"
                defaultChecked={own.weeklyOffDays !== null}
              />
              <div className="flex flex-wrap gap-3">
                {WEEKDAYS.map((d, i) => (
                  <Checkbox
                    key={d}
                    name="weeklyOffDays"
                    value={String(i)}
                    label={d.slice(0, 3)}
                    defaultChecked={eff.weeklyOffDays.includes(i)}
                  />
                ))}
              </div>
            </fieldset>
          ) : (
            <Field
              label="Time zone"
              htmlFor="timeZone"
              hint="Decides what “today” is, e.g. Asia/Kolkata"
            >
              <Input id="timeZone" name="timeZone" defaultValue={eff.timeZone} required />
            </Field>
          )}
        </ActionForm>
      </CardContent>
    </Card>
  );
}

/** A branch's periods, working-day exceptions and shifts. */
async function BranchSetup({
  branch,
  settings,
  editable,
}: {
  branch: Branch;
  settings: AttendanceSettings;
  editable: boolean;
}) {
  const from = settings.today;
  const [periods, calendar, shifts] = await Promise.all([
    api<AttendancePeriod[]>(`/attendance/periods?branchId=${branch.id}`),
    api<AttendanceCalendar>(
      `/attendance/calendar?${new URLSearchParams({ branchId: branch.id, from: shiftDay(from, -30), to: shiftDay(from, 60) })}`,
    ),
    api<AttendanceShift[]>(`/attendance/shifts?branchId=${branch.id}`),
  ]);
  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Periods</CardTitle>
          <CardDescription>
            {settings.effective.markingMode === 'PERIOD'
              ? 'Teachers mark each period; the day is worked out from them.'
              : 'Used only when the branch marks every period.'}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <ul className="flex flex-col gap-1 text-sm">
            {periods.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-2">
                <span className="flex flex-wrap items-center gap-1.5">
                  <span className="font-medium">{p.name}</span>{' '}
                  <span className="text-muted-foreground">
                    {p.startsAt}–{p.endsAt}
                  </span>
                  {p.slotType && (
                    <Badge variant="outline" className="text-[11px]">
                      {SLOT_TYPES.find((s) => s.value === p.slotType)?.label ?? p.slotType}
                    </Badge>
                  )}
                  {p.trackBiometric === false && (
                    <Badge variant="outline" className="text-[11px]">
                      No biometric
                    </Badge>
                  )}
                </span>
                {editable && (
                  <ActionForm
                    action={deletePeriod.bind(null, p.id, p.name)}
                    submitLabel="Delete"
                    submitSize="sm"
                    submitVariant="ghost"
                    confirmMessage={`Delete ${p.name}?`}
                  />
                )}
              </li>
            ))}
            {periods.length === 0 && <li className="text-muted-foreground">No periods.</li>}
          </ul>
          {editable && (
            <ActionForm
              action={addPeriod.bind(null, branch.id)}
              submitLabel="Add period / break"
              submitVariant="outline"
              resetOnSuccess
            >
              <div className="grid gap-3 sm:grid-cols-3">
                <Field label="No." htmlFor="number">
                  <Input
                    id="number"
                    name="number"
                    type="number"
                    min={1}
                    max={20}
                    defaultValue={periods.length + 1}
                    required
                  />
                </Field>
                <Field label="Name" htmlFor="pname">
                  <Input
                    id="pname"
                    name="name"
                    defaultValue={`Period ${periods.length + 1}`}
                    required
                  />
                </Field>
                <Field label="Type" htmlFor="slotType">
                  <Select id="slotType" name="slotType" defaultValue="CLASS" className="w-full">
                    {SLOT_TYPES.map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <Field label="Starts" htmlFor="startsAt">
                  <Input id="startsAt" name="startsAt" type="time" required />
                </Field>
                <Field label="Ends" htmlFor="endsAt">
                  <Input id="endsAt" name="endsAt" type="time" required />
                </Field>
                <Field label="Grace (min)" htmlFor="graceMinutes">
                  <Input
                    id="graceMinutes"
                    name="graceMinutes"
                    type="number"
                    min={0}
                    max={120}
                    defaultValue={10}
                  />
                </Field>
              </div>
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                <input type="checkbox" name="trackBiometric" defaultChecked />
                Count biometric punches in this slot (uncheck for Break / Lunch)
              </label>
            </ActionForm>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Working-day exceptions</CardTitle>
          <CardDescription>
            An extra working day, or a day without attendance, at this branch only.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <ul className="flex flex-col gap-1 text-sm">
            {calendar.exceptions.map((e) => (
              <li key={e.id} className="flex items-center justify-between gap-2">
                <span>
                  <Badge variant={e.working ? 'success' : 'outline'}>
                    {e.working ? 'Working' : 'No attendance'}
                  </Badge>{' '}
                  {niceDay(e.date)} · {e.note}
                </span>
                {editable && (
                  <ActionForm
                    action={deleteWorkingDay.bind(null, e.id)}
                    submitLabel="Remove"
                    submitSize="sm"
                    submitVariant="ghost"
                    confirmMessage={`Remove the exception on ${e.date}?`}
                  />
                )}
              </li>
            ))}
            {calendar.exceptions.length === 0 && <li className="text-muted-foreground">None.</li>}
          </ul>
          {editable && (
            <ActionForm
              action={setWorkingDay.bind(null, branch.id)}
              submitLabel="Save day"
              submitVariant="outline"
              resetOnSuccess
            >
              <div className="grid gap-3 sm:grid-cols-3">
                <Field label="Day" htmlFor="wdate">
                  <Input id="wdate" name="date" type="date" required />
                </Field>
                <Field label="That day" htmlFor="working">
                  <Select id="working" name="working" className="w-full">
                    <option value="yes">Is a working day</option>
                    <option value="no">Has no attendance</option>
                  </Select>
                </Field>
                <Field label="Why" htmlFor="note">
                  <Input id="note" name="note" required placeholder="e.g. Sports day / Bandh" />
                </Field>
              </div>
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                <input type="checkbox" name="allowBiometric" />
                On off/bandh day, allow biometric punches (Present for punched, Holiday for rest)
              </label>
            </ActionForm>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Shifts</CardTitle>
          <CardDescription>Turn device punches into Present, Late or Half day.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {shifts.length > 0 && (
            <Table className="min-w-0">
              <TableHead>
                <tr>
                  <Th>Shift</Th>
                  <Th>Hours</Th>
                  <Th>Rules</Th>
                  <Th />
                </tr>
              </TableHead>
              <tbody>
                {shifts.map((s) => (
                  <tr key={s.id}>
                    <Td>
                      <span className="font-medium">{s.name}</span>
                      <div className="text-xs text-muted-foreground">
                        {s.appliesTo === 'STAFF' ? 'Staff' : 'Students'}
                        {s.isDefault ? ' · default' : ''}
                      </div>
                    </Td>
                    <Td>
                      {s.startsAt}–{s.endsAt}
                    </Td>
                    <Td className="text-xs">
                      Late after {s.graceMinutes} min · half day after {s.halfDayAfterMinutes} min ·
                      early leave {s.earlyLeaveMinutes} min
                      {s.minFullDayMinutes
                        ? ` · full day ${Math.round(s.minFullDayMinutes / 60)} h`
                        : ''}
                    </Td>
                    <Td className="text-right">
                      {editable && (
                        <ActionForm
                          action={deleteShift.bind(null, s.id, s.name)}
                          submitLabel="Delete"
                          submitSize="sm"
                          submitVariant="ghost"
                          confirmMessage={`Delete the shift "${s.name}"?`}
                        />
                      )}
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
          {editable && (
            <ActionForm
              action={addShift.bind(null, branch.id)}
              submitLabel="Add shift"
              submitVariant="outline"
              resetOnSuccess
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Name" htmlFor="sname">
                  <Input id="sname" name="name" required placeholder="e.g. College hours" />
                </Field>
                <Field label="For" htmlFor="appliesTo">
                  <Select id="appliesTo" name="appliesTo" className="w-full">
                    <option value="STUDENT">Students</option>
                    <option value="STAFF">Staff</option>
                  </Select>
                </Field>
                <Field label="Starts" htmlFor="sstart">
                  <Input id="sstart" name="startsAt" type="time" defaultValue="09:00" required />
                </Field>
                <Field label="Ends" htmlFor="send">
                  <Input id="send" name="endsAt" type="time" defaultValue="16:30" required />
                </Field>
                <Field label="Late after (min)" htmlFor="graceMinutes">
                  <Input
                    id="graceMinutes"
                    name="graceMinutes"
                    type="number"
                    min={0}
                    defaultValue={10}
                    required
                  />
                </Field>
                <Field label="Half day after (min)" htmlFor="halfDayAfterMinutes">
                  <Input
                    id="halfDayAfterMinutes"
                    name="halfDayAfterMinutes"
                    type="number"
                    min={0}
                    defaultValue={120}
                    required
                  />
                </Field>
                <Field label="Early leave (min before end)" htmlFor="earlyLeaveMinutes">
                  <Input
                    id="earlyLeaveMinutes"
                    name="earlyLeaveMinutes"
                    type="number"
                    min={0}
                    defaultValue={30}
                    required
                  />
                </Field>
                <Field label="Full day at least (min)" htmlFor="minFullDayMinutes">
                  <Input
                    id="minFullDayMinutes"
                    name="minFullDayMinutes"
                    type="number"
                    min={0}
                    defaultValue={240}
                    required
                  />
                </Field>
              </div>
              <Checkbox name="isDefault" label="The branch's default shift" defaultChecked />
            </ActionForm>
          )}
        </CardContent>
      </Card>
    </>
  );
}
