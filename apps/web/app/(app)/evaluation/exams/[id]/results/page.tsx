/**
 * /evaluation/exams/:id/results?sectionId=&q=&page=: results of an exam (backend ADR-0035), for every
 * section the user may see or one section: each student's marks, total, percentage, PASS / FAIL
 * / INCOMPLETE, and ranks in the section and in the whole exam (1, 2, 2, 4 for ties). Exempt
 * subjects don't count; absent, or below the pass marks, in a subject is a FAIL.
 * With a grading scheme (ADR-0037) each mark shows its grade, plus the overall grade and GPA.
 * Each student's report card is a PDF; "Report cards" gives the shown students in one PDF.
 * Intermediate exams (ADR-0041): each mark shows its rank in that subject over the whole exam;
 * a subject without pass marks is never failed, and a student with no such subject at all is
 * COMPLETE ("Marks in") instead of Pass; marks may be below zero (negative marking).
 * The class average and the five best totals are over the whole exam (ADR-0042); "CSV" gives the
 * shown section's results with "out of" and rank per subject.
 * 100 students at a time: a browser needs seconds to draw the thousands of a large exam.
 */
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Field,
  Input,
  PageHeader,
  Select,
  Table,
  TableHead,
  Td,
  Th,
} from '@eduplatform/ui';
import { Download, Files, FileText } from 'lucide-react';
import { AutoSubmitForm } from '../../../../../../components/auto-submit-form';
import { Pager, pageNumber } from '../../../../../../components/pager';
import { PdfPreviewButton } from '../../../../../../components/pdf-preview-button';
import { api } from '../../../../../../lib/api';
import { isLow, markText } from '../../../../../../lib/marks';
import type { ExamDetail, ExamResults } from '../../../../../../lib/types';

const RESULT = {
  PASS: { label: 'Pass', variant: 'success' },
  FAIL: { label: 'Fail', variant: 'destructive' },
  INCOMPLETE: { label: 'Incomplete', variant: 'outline' },
  // No pass marks in the exam (ADR-0041): marks and ranks only.
  COMPLETE: { label: 'Marks in', variant: 'default' },
} as const;

const PAGE_SIZE = 100;

export default async function ResultsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ sectionId?: string; q?: string; page?: string }>;
}) {
  const { id } = await params;
  const { sectionId = '', q = '', page: pageText } = await searchParams;
  const page = pageNumber(pageText);
  const query = new URLSearchParams({ search: q, page: String(page), pageSize: `${PAGE_SIZE}` });
  if (sectionId) query.set('sectionId', sectionId);
  const [results, exam] = await Promise.all([
    api<ExamResults>(`/exams/${id}/results?${query}`),
    api<ExamDetail>(`/exams/${id}`),
  ]);
  const consolidated = exam.consolidatedExams.length > 0;
  const inSection = sectionId ? `?sectionId=${sectionId}` : '';
  const pageLink = (n: number) =>
    `/evaluation/exams/${id}/results?${new URLSearchParams({ sectionId, q, page: String(n) })}`;
  const s = results.summary;
  const { averageTotal, topFive } = results.classFigures;
  const graded = results.gradingScheme !== null;
  const withGpa = results.students.some((st) => st.gpa !== null);
  // An exam without any pass marks (JEE, EAMCET, NEET): no Passed / Failed counts.
  const passFail = results.subjects.some((sub) => sub.passMarks !== null);

  return (
    <>
      <PageHeader
        back={{ href: `/evaluation/exams/${id}`, label: 'Back to the exam' }}
        title={`${results.exam.name}: results`}
        description={`Ranks (total and per subject) are over everyone in the exam, so they are the same on every screen. Exempt subjects don't count.${
          graded ? ` Grades: ${results.gradingScheme?.name}.` : ''
        }${
          exam.internalExams.length > 0
            ? ` The marks of ${exam.internalExams.map((e) => e.name).join(', ')} are added.`
            : ''
        }`}
        actions={
          <>
            <Button asChild variant="outline">
              <a href={`/evaluation/exams/${id}/results/csv${inSection}`}>
                <Download /> CSV
              </a>
            </Button>
            <PdfPreviewButton
              href={`/evaluation/exams/${id}/report-cards${inSection}`}
              title={`${results.exam.name}: report cards`}
            >
              <FileText /> Report cards
            </PdfPreviewButton>
            {consolidated && (
              <PdfPreviewButton
                href={`/evaluation/exams/${id}/consolidated-report-cards${inSection}`}
                title={`${results.exam.name}: consolidated report cards`}
                period
              >
                <Files /> Consolidated
              </PdfPreviewButton>
            )}
          </>
        }
      />
      <AutoSubmitForm className="mb-6 flex flex-wrap items-end gap-3">
        <Field label="Section" htmlFor="sectionId">
          <Select
            id="sectionId"
            name="sectionId"
            defaultValue={sectionId}
            className="w-full sm:w-96"
          >
            <option value="">Every section you can see</option>
            {results.visibleSections.map((sec) => (
              <option key={sec.id} value={sec.id}>
                {sec.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Search" htmlFor="q">
          <Input
            id="q"
            name="q"
            defaultValue={q}
            maxLength={100}
            placeholder="Name or admission no"
            className="w-full sm:w-56"
          />
        </Field>
        <Button type="submit" variant="outline">
          Show
        </Button>
      </AutoSubmitForm>

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {(passFail
          ? [
              ['Students', s.students],
              ['Passed', s.passed],
              ['Failed', s.failed],
              ['Incomplete', s.incomplete],
              ['Average', s.averagePercentage === null ? '—' : `${s.averagePercentage}%`],
            ]
          : [
              ['Students', s.students],
              ['Marks in', s.complete],
              ['Incomplete', s.incomplete],
              ['Average', s.averagePercentage === null ? '—' : `${s.averagePercentage}%`],
            ]
        ).map(([label, value]) => (
          <Card key={label}>
            <CardHeader>
              <CardTitle className="text-sm font-medium text-muted-foreground">{label}</CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-semibold tabular-nums">{value}</CardContent>
          </Card>
        ))}
      </div>

      {averageTotal !== null && (
        <p className="mb-4 text-sm">
          <span className="text-muted-foreground">Whole exam: class average total</span>{' '}
          <span className="font-medium tabular-nums">{averageTotal}</span>
          <span className="text-muted-foreground"> · five best totals</span>{' '}
          <span className="font-medium tabular-nums">{topFive.join(', ')}</span>
        </p>
      )}

      <Table>
        <TableHead>
          <tr>
            <Th className="text-right">Rank</Th>
            <Th>Student</Th>
            <Th>Section</Th>
            {results.subjects.map((sub) => (
              <Th key={sub.subjectId} className="text-right">
                {sub.code}
                <span className="block text-[11px] font-normal normal-case text-muted-foreground">
                  /{sub.maxMarks}
                </span>
              </Th>
            ))}
            <Th className="text-right">Total</Th>
            <Th className="text-right">%</Th>
            {graded && <Th>Grade</Th>}
            {withGpa && <Th className="text-right">GPA</Th>}
            <Th>Result</Th>
            <Th className="text-right">Section rank</Th>
            <Th />
          </tr>
        </TableHead>
        <tbody>
          {results.students.length === 0 && (
            <tr>
              <Td
                colSpan={8 + results.subjects.length + (graded ? 1 : 0) + (withGpa ? 1 : 0)}
                className="py-8 text-center text-muted-foreground"
              >
                No students to show.
              </Td>
            </tr>
          )}
          {results.students.map((st) => (
            <tr key={st.studentId}>
              <Td className="text-right font-semibold tabular-nums">{st.examRank ?? '—'}</Td>
              <Td>
                <span className="font-medium">{st.fullName}</span>
                <span className="block font-mono text-xs text-muted-foreground">
                  {st.admissionNo}
                </span>
              </Td>
              <Td className="text-xs text-muted-foreground">{st.section.label}</Td>
              {results.subjects.map((sub) => {
                const cell = st.marks[sub.subjectId];
                const low = isLow(cell, sub.passMarks);
                const subjectRank = st.subjectRanks[sub.subjectId];
                return (
                  <Td
                    key={sub.subjectId}
                    className={`text-right tabular-nums ${low ? 'font-medium text-destructive' : ''}`}
                  >
                    {/* "n/a": not a subject of the student's section. */}
                    {st.subjectIds.includes(sub.subjectId) ? (
                      <>
                        {markText(cell)}
                        {(st.subjectGrades[sub.subjectId] || subjectRank) && (
                          <span className="block whitespace-nowrap text-[11px] font-normal text-muted-foreground">
                            {[st.subjectGrades[sub.subjectId], subjectRank && `rank ${subjectRank}`]
                              .filter(Boolean)
                              .join(' · ')}
                          </span>
                        )}
                      </>
                    ) : (
                      <span className="text-xs text-muted-foreground">n/a</span>
                    )}
                  </Td>
                );
              })}
              <Td className="text-right tabular-nums">
                {st.total}
                <span className="text-xs text-muted-foreground">/{st.maxTotal}</span>
              </Td>
              <Td className="text-right tabular-nums">{st.percentage ?? '—'}</Td>
              {graded && <Td className="font-medium">{st.grade ?? '—'}</Td>}
              {withGpa && <Td className="text-right tabular-nums">{st.gpa ?? '—'}</Td>}
              <Td>
                <Badge variant={RESULT[st.result].variant}>{RESULT[st.result].label}</Badge>
              </Td>
              <Td className="text-right tabular-nums">{st.sectionRank ?? '—'}</Td>
              <Td className="text-right">
                <PdfPreviewButton
                  href={`/evaluation/exams/${id}/report-cards/${st.studentId}`}
                  title={`${st.fullName}: report card`}
                  variant="link"
                  size="sm"
                >
                  Report card
                </PdfPreviewButton>
                {consolidated && (
                  <PdfPreviewButton
                    href={`/evaluation/exams/${id}/consolidated-report-cards/${st.studentId}`}
                    title={`${st.fullName}: consolidated report card`}
                    variant="link"
                    size="sm"
                    period
                  >
                    Consolidated
                  </PdfPreviewButton>
                )}
              </Td>
            </tr>
          ))}
        </tbody>
      </Table>
      <Pager page={page} pageSize={PAGE_SIZE} total={results.total} href={pageLink} />
    </>
  );
}
