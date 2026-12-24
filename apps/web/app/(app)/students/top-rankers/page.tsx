/**
 * /students/top-rankers: current students marked as top rankers (ADR-0031), with tabs for the
 * learner level (All / Expert / Medium learner / Slow learner) and the usual filters: branch,
 * academic year, any part of the structure (e.g. Junior or Senior, a group, a stream) and a
 * section of the chosen branch. A student is marked on "Edit student" (Top ranker, Learner
 * level) or with the topRanker / learnerLevel columns of an import. With the Evaluation module:
 * each student's progress report, and an "Exam report" of the filtered students as a CSV
 * (backend ADR-0042).
 */
import {
  Badge,
  Button,
  Checkbox,
  Field,
  Input,
  PageHeader,
  Table,
  TableHead,
  Td,
  Th,
} from '@eduplatform/ui';
import { Download } from 'lucide-react';
import Link from 'next/link';
import {
  filterQuery,
  StudentFilters,
  type StudentFilterValues,
} from '../../../../components/student-filters';
import { StudentCards } from '../../../../components/student-cards';
import { RowActions } from '../../../../components/student-row-actions';
import { api } from '../../../../lib/api';
import { getToday } from '../../../../lib/organization';
import { can, canAt, getMe } from '../../../../lib/me';
import { getReports } from '../../../../lib/reports';
import type {
  AcademicYear,
  Branch,
  BranchSections,
  ExamType,
  LearnerLevel,
  Page,
  StudentListItem,
  Structure,
} from '../../../../lib/types';
import { startingYearId } from '../../../../lib/years';
import { LEARNER_LEVELS } from '../labels';

interface Filters extends StudentFilterValues {
  level?: string;
  page?: string;
}

const LEVEL_BADGE: Record<LearnerLevel, 'success' | 'default' | 'warning'> = {
  EXPERT: 'success',
  MEDIUM: 'default',
  SLOW: 'warning',
};

export default async function TopRankersPage({ searchParams }: { searchParams: Promise<Filters> }) {
  const filters = await searchParams;
  const level = (Object.keys(LEARNER_LEVELS) as LearnerLevel[]).find((l) => l === filters.level);
  const query = filterQuery(filters);
  query.set('topRanker', 'true');
  query.set('show', 'current');
  query.set('page', filters.page ?? '1');
  query.set('pageSize', '50');
  if (level) query.set('learnerLevel', level);

  const me = await getMe();
  const reports = await getReports();
  const today = await getToday();
  const withMarks =
    me.enabledModules.includes('evaluation') &&
    can(me, 'evaluation.marks.view') &&
    can(me, 'evaluation.exam.view');
  const canReport = (branchId: string) =>
    withMarks && reports.progressReport && canAt(me, 'evaluation.marks.view', { branchId });
  const [result, branches, years, structure, branchSections, examTypes] = await Promise.all([
    api<Page<StudentListItem>>(`/students?${query}`),
    can(me, 'platform.branch.view') ? api<Branch[]>('/branches') : [],
    can(me, 'academic.year.view') ? api<AcademicYear[]>('/academic-years') : [],
    can(me, 'academic.structure.view') ? api<Structure>('/academic-structure') : null,
    filters.branchId && can(me, 'academic.structure.view')
      ? api<BranchSections>(`/branches/${filters.branchId}/sections`)
      : null,
    withMarks ? api<ExamType[]>('/exam-types') : [],
  ]);
  const year = years.find((y) => y.id === (filters.academicYearId || startingYearId(years, today)));
  const pages = Math.max(1, Math.ceil(result.total / result.pageSize));
  const link = (change: Partial<Filters>) =>
    `/students/top-rankers?${new URLSearchParams(
      Object.entries({ ...filters, ...change }).filter(([, v]) => v) as [string, string][],
    )}`;

  return (
    <>
      <PageHeader
        back={{ href: '/students', label: 'Back to students' }}
        title="Top rankers"
        description={`${result.total} top ranker(s)${level ? `: ${LEARNER_LEVELS[level]}` : ''}`}
      />

      <div className="mb-4 flex gap-1 overflow-x-auto border-b [&>*]:shrink-0">
        {[undefined, ...(Object.keys(LEARNER_LEVELS) as LearnerLevel[])].map((tab) => (
          <Link
            key={tab ?? 'all'}
            href={link({ level: tab, page: '1' })}
            className={`-mb-px border-b-2 px-4 py-2 text-sm ${
              level === tab
                ? 'border-primary font-medium text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            {tab ? LEARNER_LEVELS[tab] : 'All'}
          </Link>
        ))}
      </div>

      <StudentFilters
        filters={filters}
        hidden={level ? { level } : {}}
        branches={branches}
        years={years}
        structure={structure}
        sections={branchSections?.sections ?? []}
      />

      {examTypes.length > 0 && result.total > 0 && (
        <details className="mb-4">
          <summary className="cursor-pointer text-sm font-medium text-primary">
            Exam report of these {result.total} student(s)
          </summary>
          <div className="mt-2 rounded-2xl border bg-card p-4 shadow-sm">
            {/* A plain GET form: the answer is a file, so the page stays as it is. */}
            <form action="/students/top-rankers/exam-report" className="grid gap-4">
              {[...query.entries()]
                .filter(([name]) => name !== 'page' && name !== 'pageSize')
                .map(([name, value]) => (
                  <input key={name} type="hidden" name={name} value={value} />
                ))}
              <div className="grid gap-2 sm:grid-cols-3">
                {examTypes.map((t) => (
                  <Checkbox
                    key={t.id}
                    name="examTypeIds"
                    value={t.id}
                    defaultChecked
                    label={`${t.name} (${t.code})`}
                  />
                ))}
              </div>
              <div className="flex flex-wrap items-end gap-3">
                <Field label="From *" htmlFor="reportFrom">
                  <Input
                    id="reportFrom"
                    name="from"
                    type="date"
                    required
                    defaultValue={year?.startsOn.slice(0, 10)}
                    className="w-full sm:w-44"
                  />
                </Field>
                <Field label="To *" htmlFor="reportTo">
                  <Input
                    id="reportTo"
                    name="to"
                    type="date"
                    required
                    defaultValue={today}
                    className="w-full sm:w-44"
                  />
                </Field>
                <Button type="submit" variant="outline">
                  <Download /> Download CSV
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                Every exam of the ticked types between the two days: marks, out of, rank, total and
                percentage, with the number of exams each student wrote and missed.
              </p>
            </form>
          </div>
        </details>
      )}

      <div className="md:hidden">
        <StudentCards
          students={result.items}
          editable={
            new Set(
              result.items
                .filter((s) => canAt(me, 'students.student.update', { branchId: s.branch.id }))
                .map((s) => s.id),
            )
          }
          reportable={new Set(result.items.filter((s) => canReport(s.branch.id)).map((s) => s.id))}
          empty="No top rankers here. Mark a student on their Edit page (Top ranker)."
          extra={(s) =>
            s.learnerLevel && (
              <Badge variant={LEVEL_BADGE[s.learnerLevel]}>{LEARNER_LEVELS[s.learnerLevel]}</Badge>
            )
          }
        />
      </div>
      <div className="hidden md:block">
        <Table>
          <TableHead>
            <tr>
              <Th>Adm. no</Th>
              <Th>Name</Th>
              <Th>Branch</Th>
              <Th>Section</Th>
              <Th>Mobile</Th>
              <Th>Learner level</Th>
              <Th className="w-28 text-right">Actions</Th>
            </tr>
          </TableHead>
          <tbody>
            {result.items.map((s) => (
              <tr key={s.id}>
                <Td className="font-mono text-xs">{s.admissionNo}</Td>
                <Td>
                  <Link
                    href={`/students/${s.id}`}
                    className="font-medium text-primary hover:underline"
                  >
                    {s.fullName}
                    {s.surname ? ` ${s.surname}` : ''}
                  </Link>
                </Td>
                <Td>{s.branch.name}</Td>
                <Td>
                  {s.placement ? (
                    s.placement.section
                  ) : (
                    <span className="text-muted-foreground">Not placed</span>
                  )}
                </Td>
                <Td className="whitespace-nowrap tabular-nums">{s.phone ?? '—'}</Td>
                <Td>
                  {s.learnerLevel ? (
                    <Badge variant={LEVEL_BADGE[s.learnerLevel]}>
                      {LEARNER_LEVELS[s.learnerLevel]}
                    </Badge>
                  ) : (
                    <span className="text-muted-foreground">Not set</span>
                  )}
                </Td>
                <Td className="text-right">
                  <RowActions
                    id={s.id}
                    canEdit={canAt(me, 'students.student.update', { branchId: s.branch.id })}
                    canReport={canReport(s.branch.id)}
                  />
                </Td>
              </tr>
            ))}
            {result.items.length === 0 && (
              <tr>
                <Td colSpan={7} className="py-8 text-center text-muted-foreground">
                  No top rankers here. Mark a student on their Edit page (Top ranker).
                </Td>
              </tr>
            )}
          </tbody>
        </Table>
      </div>

      {pages > 1 && (
        <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
          {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
            <Link
              key={n}
              href={link({ page: String(n) })}
              className={n === result.page ? 'font-semibold' : 'text-primary hover:underline'}
            >
              {n}
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
