/**
 * /students/top-rankers/exam-report?examTypeIds=&from=&to=&(the page's filters): the filtered top
 * rankers and every exam of the ticked types between two days, as one CSV (backend ADR-0042).
 * First how many exams each student wrote and missed (also per type), then per exam each
 * subject's mark, out of and rank, total, out of, total rank and percentage. "A" = absent.
 */
import { api, errorMessage } from '../../../../../lib/api';
import { csvLine, csvResponse } from '../../../../../lib/csv';
import { markText } from '../../../../../lib/marks';
import type { MarksReport, Page, StudentListItem } from '../../../../../lib/types';
import { LEARNER_LEVELS } from '../../labels';

const FILTERS = ['search', 'branchId', 'academicYearId', 'classId', 'learnerLevel'];

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const examTypeIds = params.getAll('examTypeIds');
  const [from, to] = [params.get('from') ?? '', params.get('to') ?? ''];
  if (examTypeIds.length === 0) return problem('Tick at least one exam type');

  // Every page of the filtered list (100 students a page is the API's most).
  const query = new URLSearchParams({ topRanker: 'true', show: 'current', pageSize: '100' });
  for (const name of FILTERS) {
    const value = params.get(name);
    if (value) query.set(name, value);
  }
  const people: StudentListItem[] = [];
  for (let page = 1; ; page++) {
    query.set('page', String(page));
    const result = await api<Page<StudentListItem>>(`/students?${query}`);
    people.push(...result.items);
    if (result.items.length === 0 || people.length >= result.total) break;
  }
  if (people.length === 0) return problem('No top rankers match these filters');

  let report: MarksReport;
  try {
    report = await api('/marks-report', {
      method: 'POST',
      body: { studentIds: people.map((p) => p.id), examTypeIds, from, to },
    });
  } catch (error) {
    return problem(errorMessage(error));
  }

  const person = new Map(people.map((p) => [p.id, p]));
  const types = [...new Map(report.exams.map((e) => [e.type.id, e.type])).values()];
  const lines = [
    csvLine(['Exam types', types.map((t) => t.name).join('; ')]),
    csvLine(['From', from, 'To', to]),
    csvLine(['Exams', report.exams.length, 'A = absent']),
    '',
    csvLine([
      'Admission No',
      'Student Name',
      'Branch',
      'Section',
      'Mobile',
      'Learner Level',
      'Exams Attended',
      'Exams Absent',
      'Total Exams',
      ...types.map(
        (t) => `${t.code} attended (of ${report.exams.filter((e) => e.type.id === t.id).length})`,
      ),
      ...report.exams.flatMap((e) => {
        const exam = `${e.date} ${e.name}`;
        return [
          ...e.subjects.flatMap((s) => [
            `${exam}: ${s.name}`,
            `${exam}: ${s.code} Out Of`,
            `${exam}: ${s.code} Rank`,
          ]),
          `${exam}: Total`,
          `${exam}: Out Of`,
          `${exam}: Total Rank`,
          `${exam}: Percentage`,
        ];
      }),
    ]),
    ...report.students.map((st) => {
      const p = person.get(st.id)!;
      return csvLine([
        st.admissionNo,
        [p.fullName, p.surname].filter(Boolean).join(' '),
        p.branch.name,
        p.placement?.section,
        p.phone,
        p.learnerLevel && LEARNER_LEVELS[p.learnerLevel],
        st.attended,
        st.absent,
        report.exams.length,
        ...types.map(
          (t) => report.exams.filter((e) => e.type.id === t.id && st.results[e.id]).length,
        ),
        ...report.exams.flatMap((e) => {
          const own = st.results[e.id];
          if (!own) return [...e.subjects.flatMap(() => ['A', '', '']), 'A', '', '', ''];
          return [
            ...e.subjects.flatMap((s) => {
              const cell = own.marks[s.subjectId];
              return cell
                ? [markText(cell), s.maxMarks, own.subjectRanks[s.subjectId]]
                : ['', '', ''];
            }),
            own.total,
            own.maxTotal,
            own.rank,
            own.percentage,
          ];
        }),
      ]);
    }),
  ];
  return csvResponse(lines, `top-rankers-exam-report-${from}-to-${to}`);
}

const problem = (message: string) =>
  new Response(message, { status: 400, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
