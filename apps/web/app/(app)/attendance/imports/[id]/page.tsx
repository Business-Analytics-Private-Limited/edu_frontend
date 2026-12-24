/**
 * /attendance/imports/:id : one attendance import (ATT-0001 …): how many rows were saved, and
 * each row that was left out with its problem, to fix and upload again. No file is kept.
 */
import { Badge, PageHeader, Table, TableHead, Td, Th } from '@eduplatform/ui';
import { api } from '../../../../../lib/api';
import { getTimeZone } from '../../../../../lib/organization';
import type { AttendanceImportDetail } from '../../../../../lib/types';
import { dayOf } from '../../../../../lib/dates';

export default async function AttendanceImportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const run = await api<AttendanceImportDetail>(`/attendance/imports/${id}`);
  const timeZone = await getTimeZone();
  return (
    <>
      <PageHeader
        back={{ href: '/attendance/import', label: 'Back to import' }}
        title={`${run.code} · ${run.fileName}`}
        description={`${run.rowsSaved} of ${run.rowsTotal} row(s) saved · by ${run.createdByName} on ${dayOf(run.createdAt, timeZone)}`}
      />
      {run.excluded.length === 0 ? (
        <p className="rounded-md border bg-muted px-4 py-3 text-sm">Every row was saved.</p>
      ) : (
        <>
          <p className="mb-3 text-sm text-muted-foreground">
            <Badge variant="warning">{run.excluded.length} row(s) left out</Badge> Fix them in the
            file and upload only those rows again.
          </p>
          <Table className="min-w-0">
            <TableHead>
              <tr>
                <Th>Row</Th>
                <Th>Admission no</Th>
                <Th>Date</Th>
                <Th>Problem</Th>
              </tr>
            </TableHead>
            <tbody>
              {run.excluded.map((p) => (
                <tr key={p.row}>
                  <Td>{p.row}</Td>
                  <Td>{p.admissionNo}</Td>
                  <Td>{p.date}</Td>
                  <Td>{p.problem}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </>
      )}
    </>
  );
}
