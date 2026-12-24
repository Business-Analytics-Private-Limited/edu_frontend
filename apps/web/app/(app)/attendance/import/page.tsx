/**
 * /attendance/import : attendance from a CSV file (Excel: File → Save as → CSV), for one branch
 * (backend ADR-0039). Columns: admissionNo, date (2026-12-03 or 03/12/2026), status (P / A / L /
 * H / LV or the words), period (optional, for period-wise branches), remark (optional).
 *   1. "Check the file": every row is checked, nothing is saved;
 *   2. "Import attendance": the valid rows are saved, the rest are listed with their problem; the
 *      import record (ATT-0001 …) opens.
 * Needs "attendance.record.import" at the branch.
 */
import {
  ActionForm,
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Field,
  FileInput,
  PageHeader,
  Select,
  Table,
  TableHead,
  Td,
  Th,
} from '@eduplatform/ui';
import { Upload } from 'lucide-react';
import Link from 'next/link';
import { api } from '../../../../lib/api';
import { getTimeZone } from '../../../../lib/organization';
import { can, getMe } from '../../../../lib/me';
import { branchesForWork, branchName } from '../../../../lib/places';
import type { AttendanceImportRun, Branch } from '../../../../lib/types';
import { importAttendance } from '../actions';
import { dayOf } from '../../../../lib/dates';

const COLUMNS = [
  ['admissionNo', 'The student’s admission number', 'SV001'],
  ['date', 'The day: 2026-12-03 or 03/12/2026', '03/12/2026'],
  ['status', 'P, A, L, H, LV (or Present, Absent, Late, Half day, Leave)', 'P'],
  ['period', 'Optional: the period number, at a branch that marks every period', '2'],
  ['remark', 'Optional', 'Came at 10'],
];

export default async function ImportAttendancePage() {
  const me = await getMe();
  const timeZone = await getTimeZone();
  const allBranches = can(me, 'platform.branch.view') ? await api<Branch[]>('/branches') : [];
  const branches = branchesForWork(me, allBranches, 'attendance.record.import');
  if (branches.length === 0) {
    return (
      <>
        <PageHeader
          back={{ href: '/attendance', label: 'Back to attendance' }}
          title="Import attendance"
        />
        <EmptyState
          icon={<Upload />}
          title="Nowhere to import to"
          description="Your roles do not allow importing attendance."
        />
      </>
    );
  }
  const runs = await api<AttendanceImportRun[]>('/attendance/imports');
  const names = new Map(allBranches.map((b) => [b.id, b.name]));
  const template = `data:text/csv;charset=utf-8,${encodeURIComponent(`${COLUMNS.map((c) => c[0]).join(',')}\n${COLUMNS.map((c) => c[2]).join(',')}\n`)}`;

  return (
    <>
      <PageHeader
        back={{ href: '/attendance', label: 'Back to attendance' }}
        title="Import attendance"
        description="From a register kept in Excel, or another system."
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Upload a CSV file</CardTitle>
            <CardDescription>
              Check first: nothing is saved until you click “Import attendance”.{' '}
              <a
                href={template}
                download="attendance-template.csv"
                className="text-primary hover:underline"
              >
                Download the template
              </a>
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ActionForm
              action={importAttendance}
              submitLabel="Check the file"
              submitName="intent"
              submitValue="check"
              submitVariant="outline"
              secondary={{
                label: 'Import attendance',
                name: 'intent',
                value: 'import',
                variant: 'default',
              }}
            >
              <Field label="Branch" htmlFor="branchId">
                <Select id="branchId" name="branchId" required className="w-full sm:w-56">
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {branchName(b)}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="CSV file" htmlFor="file">
                <FileInput id="file" name="file" accept=".csv,text/csv" required />
              </Field>
            </ActionForm>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Columns</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="flex flex-col gap-2 text-sm">
              {COLUMNS.map(([name, what]) => (
                <div key={name}>
                  <dt className="font-mono text-xs">{name}</dt>
                  <dd className="text-muted-foreground">{what}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>
      </div>

      <h2 className="mb-3 mt-8 font-medium">Earlier imports</h2>
      <Table className="min-w-0">
        <TableHead>
          <tr>
            <Th>Import</Th>
            <Th>File</Th>
            <Th>Branch</Th>
            <Th>Saved</Th>
            <Th>By</Th>
          </tr>
        </TableHead>
        <tbody>
          {runs.map((r) => (
            <tr key={r.id}>
              <Td>
                <Link
                  href={`/attendance/imports/${r.id}`}
                  className="font-medium text-primary hover:underline"
                >
                  {r.code}
                </Link>
              </Td>
              <Td>{r.fileName}</Td>
              <Td>{names.get(r.branchId) ?? ''}</Td>
              <Td>
                {r.rowsSaved} of {r.rowsTotal}
                {r.excludedCount > 0 && (
                  <Badge variant="warning" className="ml-2">
                    {r.excludedCount} left out
                  </Badge>
                )}
              </Td>
              <Td>
                {r.createdByName}
                <div className="text-xs text-muted-foreground">{dayOf(r.createdAt, timeZone)}</div>
              </Td>
            </tr>
          ))}
          {runs.length === 0 && (
            <tr>
              <Td colSpan={5} className="py-6 text-center text-muted-foreground">
                No imports yet.
              </Td>
            </tr>
          )}
        </tbody>
      </Table>
    </>
  );
}
