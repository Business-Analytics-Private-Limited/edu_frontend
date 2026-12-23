/**
 * /evaluation/progress-reports: find a student and open their progress report (the +2 report
 * card: every exam of each type with ranks and CPI, public exams, attendance; backend ADR-0042).
 * With a year, a branch and a section chosen, the whole section can be printed in one PDF.
 */
import { Button, Field, Input, PageHeader, Table, TableHead, Td, Th } from '@eduplatform/ui';
import { FileText } from 'lucide-react';
import Link from 'next/link';
import {
  filterQuery,
  StudentFilters,
  type StudentFilterValues,
} from '../../../../components/student-filters';
import { api } from '../../../../lib/api';
import { can, getMe } from '../../../../lib/me';
import type {
  AcademicYear,
  Branch,
  BranchSections,
  Page,
  StudentListItem,
  Structure,
} from '../../../../lib/types';
import { startingYearId } from '../../../../lib/years';

export default async function ProgressReportsPage({
  searchParams,
}: {
  searchParams: Promise<StudentFilterValues & { page?: string }>;
}) {
  const params = await searchParams;
  const me = await getMe();
  const canStructure = can(me, 'academic.structure.view');
  const [years, branches, structure] = await Promise.all([
    can(me, 'academic.year.view') ? api<AcademicYear[]>('/academic-years') : [],
    can(me, 'platform.branch.view') ? api<Branch[]>('/branches') : [],
    canStructure ? api<Structure>('/academic-structure') : null,
  ]);
  const branchId = params.branchId ?? (branches.length === 1 ? branches[0].id : undefined);
  const filters = {
    ...params,
    branchId,
    academicYearId: params.academicYearId ?? startingYearId(years),
  };
  const query = filterQuery(filters);
  query.set('page', params.page ?? '1');
  query.set('pageSize', '50');
  const [students, branchSections] = await Promise.all([
    api<Page<StudentListItem>>(`/students?${query}`),
    branchId && canStructure ? api<BranchSections>(`/branches/${branchId}/sections`) : null,
  ]);
  const sections = branchSections?.sections ?? [];
  const section = sections.find((s) => s.id === params.sectionId);
  const pages = Math.max(1, Math.ceil(students.total / students.pageSize));
  const pageLink = (page: number) =>
    `/evaluation/progress-reports?${new URLSearchParams(
      Object.entries({ ...filters, page: String(page) }).filter(([, v]) => v) as [string, string][],
    )}`;

  return (
    <>
      <PageHeader
        title="Progress reports"
        description="A student's whole record: every exam of each type with ranks and CPI, public exams and attendance."
      />
      <StudentFilters
        filters={filters}
        branches={branches}
        years={years}
        structure={structure}
        sections={sections}
      />

      {section && filters.academicYearId ? (
        <form
          action="/evaluation/progress-reports/section"
          target="_blank"
          className="mb-4 flex flex-wrap items-end gap-3 rounded-2xl border bg-card p-4 shadow-sm"
        >
          <input type="hidden" name="sectionId" value={section.id} />
          <input type="hidden" name="academicYearId" value={filters.academicYearId} />
          <Field label="Exams from" htmlFor="from">
            <Input id="from" name="from" type="date" className="w-full sm:w-44" />
          </Field>
          <Field label="to" htmlFor="to">
            <Input id="to" name="to" type="date" className="w-full sm:w-44" />
          </Field>
          <Button type="submit" variant="outline">
            <FileText /> PDF of {section.name}
          </Button>
        </form>
      ) : (
        <p className="mb-4 text-sm text-muted-foreground">
          Choose a year, a branch and a section to print the whole section in one PDF.
        </p>
      )}

      <Table>
        <TableHead>
          <tr>
            <Th>Adm. no</Th>
            <Th>Name</Th>
            <Th>Branch and section</Th>
            <Th />
          </tr>
        </TableHead>
        <tbody>
          {students.items.length === 0 && (
            <tr>
              <Td colSpan={4} className="py-8 text-center text-muted-foreground">
                No students found.
              </Td>
            </tr>
          )}
          {students.items.map((s) => (
            <tr key={s.id}>
              <Td className="font-mono text-xs">{s.admissionNo}</Td>
              <Td className="font-medium">
                {s.fullName}
                {s.surname ? ` ${s.surname}` : ''}
              </Td>
              <Td>
                {s.branch.name}
                <span className="block text-xs text-muted-foreground">
                  {s.placement?.section ?? 'Not placed'}
                </span>
              </Td>
              <Td className="text-right">
                <Link
                  href={`/evaluation/progress-reports/${s.id}`}
                  className="whitespace-nowrap text-sm text-primary hover:underline"
                >
                  Progress report
                </Link>
              </Td>
            </tr>
          ))}
        </tbody>
      </Table>
      {pages > 1 && (
        <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
          {students.page > 1 && (
            <Link href={pageLink(students.page - 1)} className="text-primary hover:underline">
              Previous
            </Link>
          )}
          <span>
            Page {students.page} of {pages}
          </span>
          {students.page < pages && (
            <Link href={pageLink(students.page + 1)} className="text-primary hover:underline">
              Next
            </Link>
          )}
        </div>
      )}
    </>
  );
}
