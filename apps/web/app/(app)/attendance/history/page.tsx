/**
 * /attendance/history?studentId=&date=&period= : every version of one student's mark on one day,
 * newest first: who saved it, when, from where (staff, import, device, leave) and the reason for
 * a change. Nothing is overwritten (backend ADR-0021).
 */
import { Badge, PageHeader, Table, TableHead, Td, Th } from '@eduplatform/ui';
import { api } from '../../../../lib/api';
import type { AttendanceHistory, OrganizationSettings } from '../../../../lib/types';
import { SOURCE_LABEL, STATUS_LABEL, STATUS_VARIANT } from '../labels';
import { clock, niceDay } from '../../../../lib/dates';

export default async function AttendanceHistoryPage({
  searchParams,
}: {
  searchParams: Promise<{ studentId?: string; date?: string; period?: string }>;
}) {
  const params = await searchParams;
  const [history, organization] = await Promise.all([
    api<AttendanceHistory>(
      `/attendance/history?${new URLSearchParams({
        studentId: params.studentId ?? '',
        date: params.date ?? '',
        ...(params.period ? { period: params.period } : {}),
      })}`,
    ),
    api<OrganizationSettings>('/organization/settings'),
  ]);
  const tz = organization.timeZone;

  return (
    <>
      <PageHeader
        back={{
          href: `/students/${history.student.id}`,
          label: `Back to ${history.student.fullName}`,
        }}
        title={`History · ${history.student.fullName}`}
        description={`${history.student.admissionNo} · ${niceDay(history.date)}${history.period ? ` · period ${history.period}` : ''}`}
      />
      <Table>
        <TableHead>
          <tr>
            <Th>Status</Th>
            <Th>From</Th>
            <Th>Saved by</Th>
            <Th>When</Th>
            <Th>Reason / remark</Th>
          </tr>
        </TableHead>
        <tbody>
          {history.versions.map((v) => (
            <tr key={v.id} className={v.current ? '' : 'text-muted-foreground'}>
              <Td>
                <Badge variant={v.current ? STATUS_VARIANT[v.status] : 'outline'}>
                  {STATUS_LABEL[v.status]}
                </Badge>
                {v.current && <span className="ml-2 text-xs">current</span>}
              </Td>
              <Td>
                {SOURCE_LABEL[v.source]}
                {v.inTime && (
                  <div className="text-xs">
                    in {clock(v.inTime, tz)}
                    {v.outTime ? `, out ${clock(v.outTime, tz)}` : ''}
                  </div>
                )}
              </Td>
              <Td>
                {v.by}
                <div className="text-xs text-muted-foreground">{v.section}</div>
              </Td>
              <Td>
                {niceDay(v.at)} {clock(v.at, tz)}
              </Td>
              <Td>
                {v.reason && <div>{v.reason}</div>}
                {v.remark && <div className="text-xs text-muted-foreground">{v.remark}</div>}
              </Td>
            </tr>
          ))}
          {history.versions.length === 0 && (
            <tr>
              <Td colSpan={5} className="py-8 text-center text-muted-foreground">
                Not marked on this day.
              </Td>
            </tr>
          )}
        </tbody>
      </Table>
    </>
  );
}
