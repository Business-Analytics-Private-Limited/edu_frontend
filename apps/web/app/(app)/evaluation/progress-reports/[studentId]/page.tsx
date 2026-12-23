/**
 * /evaluation/progress-reports/:studentId?from=&to=&examTypeIds=: a student's progress report
 * (backend ADR-0042). For each exam type every exam, oldest first, with marks, subject ranks,
 * total, %, total rank and the CPI (Cumulative Performance Index: the average % of the exams of
 * that type so far), beside the class average and the five best totals; then public exam results
 * with the overall percentage of both years, and attendance per month with late days. Charts show the exams of a
 * type and the attendance over time. "PDF" shows the same to print.
 */
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Checkbox,
  EmptyState,
  Field,
  Input,
  PageHeader,
  Table,
  TableHead,
  Td,
  Th,
} from '@eduplatform/ui';
import { FileText, TrendingUp } from 'lucide-react';
import Link from 'next/link';
import { PdfPreviewButton } from '../../../../../components/pdf-preview-button';
import { PercentChart } from '../../../../../components/percent-chart';
import { api } from '../../../../../lib/api';
import { can, getMe } from '../../../../../lib/me';
import { markText } from '../../../../../lib/marks';
import type { ExamType, ProgressReport } from '../../../../../lib/types';
import { reportQuery } from '../query';

const one = (value: number | null) => (value === null ? '—' : value.toFixed(1));
const monthName = (month: string) =>
  new Date(`${month}-01`).toLocaleDateString('en-GB', {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });

export default async function ProgressReportPage({
  params,
  searchParams,
}: {
  params: Promise<{ studentId: string }>;
  searchParams: Promise<{ from?: string; to?: string; examTypeIds?: string | string[] }>;
}) {
  const { studentId } = await params;
  const { from = '', to = '', examTypeIds = [] } = await searchParams;
  const chosenTypes = [examTypeIds].flat();
  const query = reportQuery(
    new URLSearchParams([
      ['from', from],
      ['to', to],
      ...chosenTypes.map((id) => ['examTypeIds', id]),
    ]),
  );
  const me = await getMe();
  const [report, types] = await Promise.all([
    api<ProgressReport>(`/progress-reports/${studentId}?${query}`),
    can(me, 'evaluation.exam.view') ? api<ExamType[]>('/exam-types') : [],
  ]);
  const { student, publicExams, attendance } = report;

  return (
    <>
      <PageHeader
        back={{ href: `/students/${studentId}`, label: 'Back to the student' }}
        title={`${student.fullName}: progress report`}
        description={[
          student.admissionNo,
          student.branch,
          student.section,
          student.academicYear,
          student.parentName && `Parent: ${student.parentName}`,
        ]
          .filter(Boolean)
          .join(' · ')}
        actions={
          <PdfPreviewButton
            href={`/evaluation/progress-reports/${studentId}/pdf?${query}`}
            title={`${student.fullName}: progress report`}
            period={{ from, to }}
            variant="default"
          >
            <FileText /> PDF
          </PdfPreviewButton>
        }
      />
      <form className="mb-6 grid gap-3 rounded-2xl border bg-card p-4 shadow-sm">
        <div className="flex flex-wrap items-end gap-3">
          <Field label="Exams from" htmlFor="from">
            <Input
              id="from"
              name="from"
              type="date"
              defaultValue={from}
              className="w-full sm:w-44"
            />
          </Field>
          <Field label="to" htmlFor="to">
            <Input id="to" name="to" type="date" defaultValue={to} className="w-full sm:w-44" />
          </Field>
          <Button type="submit" variant="outline">
            Show
          </Button>
          {query.size > 0 && (
            <Link
              href={`/evaluation/progress-reports/${studentId}`}
              className="py-2 text-sm text-primary hover:underline"
            >
              Show everything
            </Link>
          )}
        </div>
        {types.length > 1 && (
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {types.map((t) => (
              <Checkbox
                key={t.id}
                name="examTypeIds"
                value={t.id}
                defaultChecked={chosenTypes.includes(t.id)}
                label={t.name}
              />
            ))}
            <span className="text-xs text-muted-foreground">None ticked = every type</span>
          </div>
        )}
      </form>

      {report.examTypes.length === 0 && (
        <EmptyState
          icon={<TrendingUp />}
          title="No exam marks in this period"
          description="Marks appear here as soon as they are entered or uploaded."
        />
      )}
      {report.examTypes.map((t) => (
        <section key={t.type.id} className="mb-8">
          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-semibold">{t.type.name}</h2>
            <p className="text-sm text-muted-foreground">
              CPI <span className="font-semibold text-foreground">{one(t.cpi)}</span> over{' '}
              {t.exams.filter((e) => e.attended).length} exam(s) written
              {t.averageRank !== null && ` · average rank ${one(t.averageRank)}`}
            </p>
          </div>
          {/* One exam is a point, not a line: the table says it better. */}
          {t.exams.length > 1 && (
            <div className="mb-3 rounded-2xl border bg-card p-3 shadow-sm">
              <PercentChart
                labels={t.exams.map((e) => e.name)}
                series={[
                  { name: 'Marks %', data: t.exams.map((e) => (e.attended ? e.percentage : null)) },
                  { name: 'CPI', data: t.exams.map((e) => e.cpi) },
                ]}
              />
            </div>
          )}
          <Table>
            <TableHead>
              <tr>
                <Th>Date</Th>
                <Th>Exam</Th>
                {t.subjects.map((s) => (
                  <Th key={s.subjectId} className="text-right" title={s.name}>
                    {s.code}
                  </Th>
                ))}
                <Th className="text-right">Total</Th>
                <Th className="text-right">%</Th>
                <Th className="text-right">Rank</Th>
                <Th className="text-right" title="Average % of the exams of this type so far">
                  CPI
                </Th>
                <Th className="text-right">Class average</Th>
                <Th>Five best totals</Th>
              </tr>
            </TableHead>
            <tbody>
              {t.exams.map((e) => (
                <tr key={e.id}>
                  <Td className="whitespace-nowrap">{e.date}</Td>
                  <Td>
                    <Link
                      href={`/evaluation/exams/${e.id}/results`}
                      className="text-primary hover:underline"
                    >
                      {e.name}
                    </Link>
                  </Td>
                  {t.subjects.map((s) => (
                    <Td key={s.subjectId} className="text-right tabular-nums">
                      {markText(e.marks[s.subjectId])}
                      {e.subjectRanks[s.subjectId] && (
                        <span className="block whitespace-nowrap text-[11px] text-muted-foreground">
                          rank {e.subjectRanks[s.subjectId]}
                        </span>
                      )}
                    </Td>
                  ))}
                  <Td className="whitespace-nowrap text-right tabular-nums">
                    {e.total}
                    <span className="text-xs text-muted-foreground">/{e.maxTotal}</span>
                  </Td>
                  <Td className="text-right tabular-nums">{e.percentage ?? '—'}</Td>
                  <Td className="text-right font-medium tabular-nums">{e.rank ?? '—'}</Td>
                  <Td className="text-right font-semibold tabular-nums">{one(e.cpi)}</Td>
                  <Td className="text-right tabular-nums">{one(e.classFigures.averageTotal)}</Td>
                  <Td className="whitespace-nowrap text-xs tabular-nums">
                    {e.classFigures.topFive.join(', ') || '—'}
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </section>
      ))}
      {report.examTypes.length > 0 && (
        <p className="mb-8 text-xs text-muted-foreground">
          CPI = Cumulative Performance Index: the average percentage of the exams of that type so
          far, leaving out exams the student missed. Ranks and class figures are over everyone in
          the exam.
        </p>
      )}

      {publicExams.results.length > 0 && (
        <Card className="mb-8">
          <CardHeader>
            <CardTitle>Public exams</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4">
            {publicExams.results.map((r) => (
              <div key={r.id} className="border-b pb-3 text-sm last:border-0 last:pb-0">
                <p className="font-medium">
                  {r.type.name}{' '}
                  <span className="font-normal text-muted-foreground">
                    {[
                      r.hallTicket && `Hall ticket ${r.hallTicket}`,
                      r.applicationNo && `Application ${r.applicationNo}`,
                      r.category,
                      r.examMode,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </p>
                <p className="mt-1 tabular-nums">
                  {r.marks.map((m) => `${m.name} ${m.marks ?? 'AB'}`).join(' · ')}
                </p>
                <p className="mt-1 tabular-nums">
                  {[
                    r.total !== null &&
                      `Total ${r.total}${r.maxTotal === null ? '' : `/${r.maxTotal}`}`,
                    r.percentage !== null && `${r.percentage}%`,
                    r.grade && `Grade ${r.grade}`,
                    r.rank !== null && `Rank ${r.rank}`,
                    r.categoryRank !== null && `Category rank ${r.categoryRank}`,
                    r.result,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>
            ))}
            {publicExams.overall && (
              <p className="text-sm font-semibold">
                Overall (1st year + 2nd year): {publicExams.overall.percentage}% (
                {publicExams.overall.total}/{publicExams.overall.maxTotal})
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {attendance && (
        <section className="max-w-xl">
          <h2 className="mb-2 text-lg font-semibold">
            Attendance{attendance.percentage !== null && `: ${attendance.percentage}%`}
          </h2>
          {attendance.months.length > 1 && (
            <div className="mb-3 rounded-2xl border bg-card p-3 shadow-sm">
              <p className="px-2 text-sm font-medium">Days present, % per month</p>
              <PercentChart
                type="bar"
                labels={attendance.months.map((m) => monthName(m.month))}
                series={[
                  {
                    name: 'Present',
                    data: attendance.months.map((m) =>
                      m.marked ? Math.round((m.present / m.marked) * 1000) / 10 : null,
                    ),
                  },
                ]}
              />
            </div>
          )}
          <Table className="min-w-0">
            <TableHead>
              <tr>
                <Th>Month</Th>
                <Th className="text-right">Days marked</Th>
                <Th className="text-right">Present</Th>
                <Th className="text-right">Absent</Th>
                <Th className="text-right">Came late</Th>
              </tr>
            </TableHead>
            <tbody>
              {attendance.months.map((m) => (
                <tr key={m.month}>
                  <Td>{monthName(m.month)}</Td>
                  <Td className="text-right tabular-nums">{m.marked}</Td>
                  <Td className="text-right tabular-nums">{m.present}</Td>
                  <Td className="text-right tabular-nums">{m.absent}</Td>
                  <Td className="text-right tabular-nums">{m.late}</Td>
                </tr>
              ))}
              <tr className="font-medium">
                <Td>Total</Td>
                <Td className="text-right tabular-nums">{attendance.marked}</Td>
                <Td className="text-right tabular-nums">{attendance.present}</Td>
                <Td className="text-right tabular-nums">{attendance.absent}</Td>
                <Td className="text-right tabular-nums">{attendance.late}</Td>
              </tr>
            </tbody>
          </Table>
        </section>
      )}
    </>
  );
}
