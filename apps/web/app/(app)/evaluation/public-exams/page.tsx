/**
 * /evaluation/public-exams?academicYearId=&typeId=&branchId=&search=&page=: the official results
 * of board and entrance exams (Jr / Sr IPE, JEE, EAMCET ...; backend ADR-0042), with filters. They
 * come from an uploaded sheet; a wrong one can be deleted or uploaded again.
 */
import {
  ActionForm,
  Button,
  Field,
  Input,
  PageHeader,
  Select,
  Table,
  TableHead,
  Td,
  Th,
} from '@eduplatform/ui';
import { ListChecks, Upload } from 'lucide-react';
import Link from 'next/link';
import { AutoSubmitForm } from '../../../../components/auto-submit-form';
import { api } from '../../../../lib/api';
import { can, canAt, getMe } from '../../../../lib/me';
import { getReports } from '../../../../lib/reports';
import type {
  AcademicYear,
  Branch,
  Page,
  PublicExamResultRow,
  PublicExamType,
} from '../../../../lib/types';
import { deletePublicResult } from './actions';

interface Filters {
  academicYearId?: string;
  typeId?: string;
  branchId?: string;
  search?: string;
  page?: string;
}

const FILTERS = ['academicYearId', 'typeId', 'branchId', 'search'] as const;

export default async function PublicExamsPage({
  searchParams,
}: {
  searchParams: Promise<Filters>;
}) {
  const filters = await searchParams;
  const me = await getMe();
  const reports = await getReports();
  const query = new URLSearchParams({ page: filters.page ?? '1', pageSize: '50' });
  for (const name of FILTERS) if (filters[name]) query.set(name, filters[name]);
  const [results, types, years, branches] = await Promise.all([
    api<Page<PublicExamResultRow>>(`/public-exam-results?${query}`),
    can(me, 'evaluation.exam.view') ? api<PublicExamType[]>('/public-exam-types') : [],
    can(me, 'academic.year.view') ? api<AcademicYear[]>('/academic-years') : [],
    can(me, 'platform.branch.view') ? api<Branch[]>('/branches') : [],
  ]);
  const pages = Math.max(1, Math.ceil(results.total / results.pageSize));
  const filtered = FILTERS.some((name) => filters[name]);
  const pageLink = (page: number) => {
    query.set('page', String(page));
    query.delete('pageSize');
    return `/evaluation/public-exams?${query}`;
  };

  return (
    <>
      <PageHeader
        title="Public exams"
        description="Official results of board and entrance exams. They appear on each student's progress report."
        actions={
          <>
            {canAt(me, 'evaluation.settings.update', {}) && (
              <Button asChild variant="outline">
                <Link href="/evaluation/public-exams/types">
                  <ListChecks /> Exams and papers
                </Link>
              </Button>
            )}
            {can(me, 'evaluation.marks.import') && (
              <Button asChild>
                <Link href="/evaluation/public-exams/upload">
                  <Upload /> Upload results
                </Link>
              </Button>
            )}
          </>
        }
      />
      <AutoSubmitForm className="mb-6 flex flex-wrap items-end gap-3 rounded-2xl border bg-card p-4 shadow-sm">
        <Field label="Academic year" htmlFor="academicYearId">
          <Select
            id="academicYearId"
            name="academicYearId"
            defaultValue={filters.academicYearId ?? ''}
            className="w-full sm:w-40"
          >
            <option value="">Every year</option>
            {years.map((y) => (
              <option key={y.id} value={y.id}>
                {y.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Exam" htmlFor="typeId">
          <Select
            id="typeId"
            name="typeId"
            defaultValue={filters.typeId ?? ''}
            className="w-full sm:w-52"
          >
            <option value="">Every exam</option>
            {types.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </Select>
        </Field>
        {branches.length > 1 && (
          <Field label="Branch" htmlFor="branchId">
            <Select
              id="branchId"
              name="branchId"
              defaultValue={filters.branchId ?? ''}
              className="w-full sm:w-44"
            >
              <option value="">Every branch</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </Select>
          </Field>
        )}
        <Field label="Search" htmlFor="search">
          <Input
            id="search"
            name="search"
            defaultValue={filters.search}
            maxLength={40}
            placeholder="Admission no or hall ticket"
            className="w-full sm:w-56"
          />
        </Field>
        <Button type="submit" variant="outline">
          Show
        </Button>
      </AutoSubmitForm>

      <p className="mb-2 text-sm text-muted-foreground">{results.total} result(s)</p>
      <Table>
        <TableHead>
          <tr>
            <Th>Student</Th>
            <Th>Exam</Th>
            <Th>Branch and section</Th>
            <Th>Hall ticket</Th>
            <Th>Marks</Th>
            <Th className="text-right">Total</Th>
            <Th className="text-right">%</Th>
            <Th>Result</Th>
            <Th>Added</Th>
            <Th />
          </tr>
        </TableHead>
        <tbody>
          {results.items.length === 0 && (
            <tr>
              <Td colSpan={10} className="py-8 text-center text-muted-foreground">
                {filtered
                  ? 'No results match these filters.'
                  : types.length === 0
                    ? 'No results yet. First add the exams under "Exams and papers".'
                    : 'No results yet. Upload a sheet of results.'}
              </Td>
            </tr>
          )}
          {results.items.map((r) => (
            <tr key={r.id}>
              <Td>
                <Link
                  href={
                    reports.progressReport
                      ? `/evaluation/progress-reports/${r.student.id}`
                      : `/students/${r.student.id}`
                  }
                  className="font-medium text-primary hover:underline"
                >
                  {r.student.fullName}
                </Link>
                <span className="block font-mono text-xs text-muted-foreground">
                  {r.student.admissionNo}
                </span>
              </Td>
              <Td className="whitespace-nowrap">
                {r.type.name}
                <span className="block text-xs text-muted-foreground">{r.academicYear}</span>
              </Td>
              <Td>
                {r.branch.name}
                <span className="block text-xs text-muted-foreground">{r.section}</span>
              </Td>
              <Td className="font-mono text-xs">{r.hallTicket ?? r.applicationNo ?? '—'}</Td>
              <Td className="min-w-48 text-xs">
                {r.marks.map((m) => `${m.code} ${m.marks ?? 'AB'}`).join(' · ') || '—'}
              </Td>
              <Td className="whitespace-nowrap text-right tabular-nums">
                {r.total ?? '—'}
                {r.maxTotal !== null && (
                  <span className="text-xs text-muted-foreground">/{r.maxTotal}</span>
                )}
              </Td>
              <Td className="text-right tabular-nums">{r.percentage ?? '—'}</Td>
              <Td className="whitespace-nowrap text-xs">
                {r.result ?? '—'}
                {r.grade && <span className="block">Grade {r.grade}</span>}
                {r.rank !== null && <span className="block">Rank {r.rank}</span>}
                {r.categoryRank !== null && (
                  <span className="block">Category rank {r.categoryRank}</span>
                )}
              </Td>
              <Td className="whitespace-nowrap text-xs text-muted-foreground">
                {r.createdAt.slice(0, 10)}
              </Td>
              <Td className="text-right">
                {canAt(me, 'evaluation.marks.import', { branchId: r.branch.id }) && (
                  <ActionForm
                    action={deletePublicResult.bind(null, r.id)}
                    submitLabel="Delete"
                    pendingLabel="…"
                    confirmMessage={`Delete the ${r.type.name} result of ${r.student.fullName}?`}
                    submitVariant="outline"
                    submitSize="sm"
                  />
                )}
              </Td>
            </tr>
          ))}
        </tbody>
      </Table>
      {pages > 1 && (
        <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
          {results.page > 1 && (
            <Link href={pageLink(results.page - 1)} className="text-primary hover:underline">
              Previous
            </Link>
          )}
          <span>
            Page {results.page} of {pages}
          </span>
          {results.page < pages && (
            <Link href={pageLink(results.page + 1)} className="text-primary hover:underline">
              Next
            </Link>
          )}
        </div>
      )}
    </>
  );
}
