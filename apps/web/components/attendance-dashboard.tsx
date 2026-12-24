/**
 * The Attendance part of the home page (backend ADR-0039). The API sends only the widgets the
 * user may see (null for the rest), already limited to their branches:
 *   - today's students per branch: sections marked, present %, not a working day;
 *   - the last two weeks' present % (bars);
 *   - staff today per branch;
 *   - their own check-in (staff);
 *   - leave waiting for an answer, defaulters, devices online and unknown punches.
 */
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle } from '@eduplatform/ui';
import Link from 'next/link';
import type { AttendanceDashboard } from '../lib/types';

export function AttendanceWidgets({
  data,
  timeZone,
}: {
  data: Extract<AttendanceDashboard, { enabled: true }>;
  timeZone: string;
}) {
  const time = (iso: string | null) =>
    iso
      ? new Intl.DateTimeFormat('en-GB', {
          timeZone,
          hour: '2-digit',
          minute: '2-digit',
          hourCycle: 'h23',
        }).format(new Date(iso))
      : '—';
  const tiles = [
    data.students && {
      label: 'Present today',
      value: data.students.total.percentage === null ? '—' : `${data.students.total.percentage}%`,
      note: `${data.students.total.sectionsMarked} of ${data.students.total.sections} sections marked`,
      href: '/attendance',
    },
    data.pendingLeave !== null && {
      label: 'Leave waiting',
      value: String(data.pendingLeave),
      note: 'requests to answer',
      href: '/attendance/leave',
    },
    data.defaulters !== null && {
      label: `Under ${data.threshold}%`,
      value: String(data.defaulters),
      note: 'students, last 30 days',
      href: '/attendance/report?kind=defaulters',
    },
    data.devices && {
      label: 'Devices online',
      value: `${data.devices.online} / ${data.devices.total}`,
      note: data.devices.unmappedPunches
        ? `${data.devices.unmappedPunches} unknown punches`
        : 'all punches known',
      href: '/attendance/devices',
    },
  ].filter(Boolean) as { label: string; value: string; note: string; href: string }[];

  return (
    <section className="mt-8">
      <h2 className="mb-3 text-lg font-semibold">Attendance</h2>
      {tiles.length > 0 && (
        <div className="mb-4 grid grid-cols-2 gap-4 md:grid-cols-4">
          {tiles.map((t) => (
            <Link
              key={t.label}
              href={t.href}
              className="rounded-lg border bg-card p-4 hover:bg-accent/40"
            >
              <div className="text-sm text-muted-foreground">{t.label}</div>
              <div className="text-2xl font-semibold">{t.value}</div>
              <div className="text-xs text-muted-foreground">{t.note}</div>
            </Link>
          ))}
        </div>
      )}
      <div className="grid gap-4 lg:grid-cols-3">
        {data.me && (
          <Card>
            <CardHeader>
              <CardTitle>My day</CardTitle>
              <CardDescription>
                {data.me.checkIn
                  ? `In at ${time(data.me.checkIn)}${data.me.checkOut ? `, out at ${time(data.me.checkOut)}` : ''}`
                  : 'Not checked in yet'}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Link
                href="/attendance/me"
                className="text-sm font-medium text-primary hover:underline"
              >
                {data.me.checkIn
                  ? data.me.checkOut
                    ? 'See my attendance'
                    : 'Check out'
                  : 'Check in'}
              </Link>
            </CardContent>
          </Card>
        )}
        {data.students && (
          <Card className={data.me ? 'lg:col-span-2' : 'lg:col-span-2'}>
            <CardHeader>
              <CardTitle>Students today</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3 text-sm">
              {data.students.branches.map((b) => (
                <div key={b.branchId} className="flex flex-wrap items-center justify-between gap-2">
                  <Link
                    href={`/attendance?branchId=${b.branchId}`}
                    className="font-medium hover:underline"
                  >
                    {b.name}
                  </Link>
                  {b.workingDay ? (
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="text-muted-foreground">
                        {b.sectionsMarked} of {b.sections} sections · {b.counts.ABSENT} absent ·{' '}
                        {b.counts.LATE} late
                      </span>
                      {b.percentage !== null && (
                        <Badge variant={b.percentage >= data.threshold ? 'success' : 'destructive'}>
                          {b.percentage}%
                        </Badge>
                      )}
                    </span>
                  ) : (
                    <Badge variant="outline">{b.reason ?? 'Not a working day'}</Badge>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>
        )}
        {data.trend && data.trend.length > 0 && (
          <Card className="min-w-0 lg:col-span-2">
            <CardHeader>
              <CardTitle>Last two weeks</CardTitle>
              <CardDescription>Students present each working day</CardDescription>
            </CardHeader>
            <CardContent>
              <div
                className="flex items-end gap-1"
                role="img"
                aria-label="Present percentage per day"
              >
                {data.trend.map((d) => (
                  <div
                    key={d.date}
                    className="flex flex-1 flex-col items-center gap-1"
                    title={`${d.date}: ${d.percentage ?? '—'}%`}
                  >
                    {/* A fixed-height box, so the bar's % height has something to be a % of. */}
                    <div className="flex h-24 w-full items-end">
                      <div
                        className={`w-full rounded-t ${d.percentage !== null && d.percentage < data.threshold ? 'bg-destructive/70' : 'bg-primary/70'}`}
                        style={{ height: `${Math.max(2, d.percentage ?? 0)}%` }}
                      />
                    </div>
                    <span className="text-[10px] text-muted-foreground">{d.date.slice(8)}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
        {data.staff && (
          <Card>
            <CardHeader>
              <CardTitle>Staff today</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-2 text-sm">
              {data.staff.map((b) => (
                <Link
                  key={b.branchId}
                  href={`/attendance/staff?branchId=${b.branchId}`}
                  className="flex justify-between gap-2 hover:underline"
                >
                  <span className="font-medium">{b.name}</span>
                  <span className="text-muted-foreground">
                    {b.staff - b.notMarked} of {b.staff} in
                    {b.counts.LATE ? ` · ${b.counts.LATE} late` : ''}
                  </span>
                </Link>
              ))}
            </CardContent>
          </Card>
        )}
      </div>
    </section>
  );
}
