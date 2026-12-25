/**
 * /attendance/report?kind=&branchId=&classId=&date=&month=&from=&to=&page= : attendance reports
 * (backend ADR-0039), each also downloadable as CSV, Excel or PDF ("attendance.report.export"):
 *   - daily: every section of a branch on one day;
 *   - monthly register: a section's month, P / A / L / H / Lv per day;
 *   - student %: each student's counts and percentage (a section, or a whole branch);
 *   - class summary: each section's percentage over a period;
 *   - staff: each staff member's days over a period;
 *   - defaulters: students under the threshold over a period.
 * The screen shows 100 rows at a time (a branch can have thousands of students); a download has all.
 * Percentage: present and late count fully, a half day half, leave doesn't count.
 */
import {
  Badge,
  Button,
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
import { BarChart3, Download } from 'lucide-react';
import Link from 'next/link';
import { Pager, pageNumber } from '../../../../components/pager';
import { api } from '../../../../lib/api';
import { todayIn } from '../../../../lib/dates';
import { branchesWith, can, getMe } from '../../../../lib/me';
import { branchName } from '../../../../lib/places';
import { pickerData } from '../../../../lib/structure';
import type { Branch, OrganizationSettings, ReportTable } from '../../../../lib/types';

const KINDS = [
  { value: 'daily', label: 'Daily', needs: ['branch', 'date'] },
  { value: 'monthly-register', label: 'Monthly register', needs: ['section', 'month'] },
  { value: 'student-percentage', label: 'Student %', needs: ['branch', 'section?', 'range'] },
  { value: 'class-summary', label: 'Class summary', needs: ['branch', 'range'] },
  { value: 'staff', label: 'Staff', needs: ['branch', 'range'] },
  { value: 'defaulters', label: 'Defaulters', needs: ['branch', 'section?', 'range'] },
] as const;

type Params = {
  kind?: string;
  branchId?: string;
  classId?: string;
  date?: string;
  month?: string;
  from?: string;
  to?: string;
  page?: string;
};

const PAGE_SIZE = 100;

export default async function AttendanceReportPage({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  const params = await searchParams;
  const me = await getMe();
  const kind = KINDS.find((k) => k.value === params.kind) ?? KINDS[0];
  const needs: readonly string[] = kind.needs;
  const reach = branchesWith(
    me,
    kind.value === 'staff' ? 'attendance.staff.view' : 'attendance.report.view',
  );
  const [allBranches, organization] = await Promise.all([
    can(me, 'platform.branch.view') ? api<Branch[]>('/branches') : [],
    api<OrganizationSettings>('/organization/settings'),
  ]);
  const branches = allBranches.filter((b) => reach === 'all' || reach.includes(b.id));
  if (branches.length === 0) {
    return (
      <>
        <PageHeader title="Attendance reports" />
        <EmptyState
          icon={<BarChart3 />}
          title="No branch"
          description="Your roles do not include these reports."
        />
      </>
    );
  }
  const today = todayIn(organization.timeZone);
  const branch = branches.find((b) => b.id === params.branchId) ?? branches[0];
  const sections = can(me, 'academic.structure.view')
    ? (await pickerData([branch.id])).sections
    : [];
  const filled: Record<string, string> = {
    branchId: branch.id,
    date: params.date ?? today,
    month: params.month ?? today.slice(0, 7),
    from: params.from ?? `${today.slice(0, 8)}01`,
    to: params.to ?? today,
    classId: params.classId && sections.some((s) => s.id === params.classId) ? params.classId : '',
  };
  if (needs.includes('section') && !filled.classId && sections[0]) filled.classId = sections[0].id;

  const query = new URLSearchParams();
  if (needs.includes('branch')) query.set('branchId', filled.branchId);
  if (needs.includes('section') || (needs.includes('section?') && filled.classId))
    query.set('classId', filled.classId);
  if (needs.includes('date')) query.set('date', filled.date);
  if (needs.includes('month')) query.set('month', filled.month);
  if (needs.includes('range')) {
    query.set('from', filled.from);
    query.set('to', filled.to);
  }
  const ready = !needs.includes('section') || filled.classId;
  const page = pageNumber(params.page);
  const table = ready
    ? await api<ReportTable>(
        `/attendance/reports/${kind.value}?${query}&page=${page}&pageSize=${PAGE_SIZE}`,
      )
    : null;
  const canExport = can(me, 'attendance.report.export');
  const download = (format: string) =>
    `/attendance/report/download?${new URLSearchParams({ kind: kind.value, format, ...Object.fromEntries(query) })}`;

  const pageLink = (n: number) =>
    `/attendance/report?${new URLSearchParams({ kind: kind.value, ...Object.fromEntries(query), page: String(n) })}`;

  return (
    <>
      <PageHeader
        title="Attendance reports"
        description={table ? `${table.title} · ${table.subtitle}` : undefined}
      />
      <nav className="mb-4 flex flex-wrap gap-2" aria-label="Reports">
        {KINDS.map((k) => (
          <Link
            key={k.value}
            href={`/attendance/report?${new URLSearchParams({ kind: k.value, branchId: branch.id })}`}
            className={`rounded-md border px-3 py-1.5 text-sm ${k.value === kind.value ? 'border-primary bg-primary text-primary-foreground' : 'hover:bg-accent'}`}
          >
            {k.label}
          </Link>
        ))}
      </nav>

      <form className="mb-6 flex flex-wrap items-end gap-3">
        <input type="hidden" name="kind" value={kind.value} />
        <Field label="Branch" htmlFor="branchId">
          <Select id="branchId" name="branchId" defaultValue={branch.id} className="w-full sm:w-44">
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {branchName(b)}
              </option>
            ))}
          </Select>
        </Field>
        {(needs.includes('section') || needs.includes('section?')) && (
          <Field label="Section" htmlFor="classId">
            <Select
              id="classId"
              name="classId"
              defaultValue={filled.classId}
              className="w-full sm:w-72"
            >
              {needs.includes('section?') && <option value="">Every section</option>}
              {sections.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.path} › {s.name}
                </option>
              ))}
            </Select>
          </Field>
        )}
        {needs.includes('date') && (
          <Field label="Day" htmlFor="date">
            <Input id="date" name="date" type="date" defaultValue={filled.date} max={today} />
          </Field>
        )}
        {needs.includes('month') && (
          <Field label="Month" htmlFor="month">
            <Input id="month" name="month" type="month" defaultValue={filled.month} />
          </Field>
        )}
        {needs.includes('range') && (
          <>
            <Field label="From" htmlFor="from">
              <Input id="from" name="from" type="date" defaultValue={filled.from} />
            </Field>
            <Field label="To" htmlFor="to">
              <Input id="to" name="to" type="date" defaultValue={filled.to} />
            </Field>
          </>
        )}
        <Button type="submit" variant="outline">
          Show
        </Button>
      </form>

      {table && (
        <>
          {canExport && (
            <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
              <Download className="size-4 text-muted-foreground" />
              <span className="text-muted-foreground">Download:</span>
              {[
                ['csv', 'CSV'],
                ['xlsx', 'Excel'],
                ['pdf', 'PDF'],
              ].map(([format, label]) => (
                <a
                  key={format}
                  href={download(format)}
                  className="font-medium text-primary hover:underline"
                >
                  {label}
                </a>
              ))}
            </div>
          )}
          <Table>
            <TableHead>
              <tr>
                {table.columns.map((c) => (
                  <Th key={c.key}>{c.label}</Th>
                ))}
              </tr>
            </TableHead>
            <tbody>
              {table.rows.map((row, i) => (
                <tr key={i}>
                  {table.columns.map((c) => (
                    <Td key={c.key} className="whitespace-nowrap">
                      {c.key === 'percentage' && typeof row[c.key] === 'number' ? (
                        <Badge variant={(row[c.key] as number) >= 75 ? 'success' : 'destructive'}>
                          {row[c.key]}%
                        </Badge>
                      ) : (
                        (row[c.key] ?? '—')
                      )}
                    </Td>
                  ))}
                </tr>
              ))}
              {table.rows.length === 0 && (
                <tr>
                  <Td
                    colSpan={table.columns.length}
                    className="py-8 text-center text-muted-foreground"
                  >
                    Nothing to show for this choice.
                  </Td>
                </tr>
              )}
            </tbody>
          </Table>
          <Pager page={page} pageSize={PAGE_SIZE} total={table.total} href={pageLink} />
          <p className="mt-2 text-xs text-muted-foreground">
            P present · A absent · L late · H half day · Lv on leave. Present and late count fully,
            a half day half; leave doesn’t count against the student.
          </p>
        </>
      )}
    </>
  );
}
