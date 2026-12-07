/**
 * /attendance : the super admin's view of attendance in every organization (backend ADR-0039):
 * today's students marked and present %, staff present, devices online and their last punch,
 * alerts in the last 30 days and leave waiting. Counts only: no student or staff names leave
 * an organization.
 */
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  PageHeader,
  Table,
  TableHead,
  Td,
  Th,
} from '@eduplatform/ui';
import Link from 'next/link';
import { api } from '../../../lib/api';
import type { AttendanceOverview } from '../../../lib/types';

const TYPE: Record<string, string> = {
  SCHOOL: 'School',
  INTERMEDIATE: 'Intermediate',
  DEGREE: 'Degree',
  ENGINEERING: 'Engineering',
};

export default async function AttendanceOverviewPage() {
  const data = await api<AttendanceOverview>('/super-admin/attendance/overview');
  const tiles = [
    [
      'Organizations with attendance',
      `${data.totals.withAttendance} of ${data.totals.organizations}`,
    ],
    ['Students marked today', String(data.totals.studentsMarkedToday)],
    ['Devices online', `${data.totals.devicesOnline} of ${data.totals.devices}`],
  ];
  return (
    <>
      <PageHeader
        title="Attendance overview"
        description="Every organization today. Counts only, no names."
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        {tiles.map(([label, value]) => (
          <Card key={label}>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">{label}</CardTitle>
            </CardHeader>
            <CardContent>
              <span className="text-3xl font-semibold">{value}</span>
            </CardContent>
          </Card>
        ))}
      </div>
      <Table>
        <TableHead>
          <tr>
            <Th>Organization</Th>
            <Th>Students today</Th>
            <Th>Staff in</Th>
            <Th>Devices</Th>
            <Th>Alerts (30 days)</Th>
            <Th>Leave waiting</Th>
          </tr>
        </TableHead>
        <tbody>
          {data.organizations.map((o) => (
            <tr key={o.id}>
              <Td>
                <Link
                  href={`/organizations/${o.id}`}
                  className="font-medium text-primary hover:underline"
                >
                  {o.name}
                </Link>
                <div className="text-xs text-muted-foreground">
                  {TYPE[o.type] ?? o.type} · {o.branches} branch(es)
                  {o.status === 'SUSPENDED' ? ' · suspended' : ''}
                </div>
              </Td>
              {o.enabled ? (
                <>
                  <Td>
                    {o.studentsMarked} in {o.sectionsMarked} section(s)
                    {o.percentage !== null && (
                      <Badge
                        variant={o.percentage >= 75 ? 'success' : 'destructive'}
                        className="ml-2"
                      >
                        {o.percentage}%
                      </Badge>
                    )}
                  </Td>
                  <Td>{o.staffPresent}</Td>
                  <Td>
                    {o.devices === 0 ? (
                      <span className="text-muted-foreground">none</span>
                    ) : (
                      <>
                        {o.devicesOnline} of {o.devices} online
                        {o.lastPunchAt && (
                          <div className="text-xs text-muted-foreground">
                            last punch{' '}
                            {new Date(o.lastPunchAt).toLocaleString('en-GB', {
                              dateStyle: 'medium',
                              timeStyle: 'short',
                            })}
                          </div>
                        )}
                      </>
                    )}
                  </Td>
                  <Td>{o.alertsLast30Days}</Td>
                  <Td>{o.pendingLeave}</Td>
                </>
              ) : (
                <Td colSpan={5} className="text-muted-foreground">
                  Attendance is not switched on.
                </Td>
              )}
            </tr>
          ))}
        </tbody>
      </Table>
    </>
  );
}
