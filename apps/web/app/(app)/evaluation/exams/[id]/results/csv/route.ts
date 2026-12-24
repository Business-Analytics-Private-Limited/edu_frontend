/**
 * /evaluation/exams/:id/results/csv?sectionId=: an exam's results as a CSV, laid out like a
 * +2 college's examination sheet (backend ADR-0042): for each subject the mark, out of and rank,
 * then total, out of, total rank and percentage. For every section the user may see, or one.
 */
import { api } from '../../../../../../../lib/api';
import { csvLine, csvResponse } from '../../../../../../../lib/csv';
import { markText } from '../../../../../../../lib/marks';
import type { ExamResults } from '../../../../../../../lib/types';

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sectionId = new URL(request.url).searchParams.get('sectionId');
  const results = await api<ExamResults>(
    `/exams/${id}/results${sectionId ? `?sectionId=${encodeURIComponent(sectionId)}` : ''}`,
  );
  const lines = [
    csvLine([
      'S.No',
      'Admission No',
      'Student Name',
      'Section',
      ...results.subjects.flatMap((s) => [s.name, `${s.code} Out Of`, `${s.code} Rank`]),
      'Total Marks',
      'Out Of',
      'Total Rank',
      'Percentage',
    ]),
    ...results.students.map((st, i) =>
      csvLine([
        i + 1,
        st.admissionNo,
        st.fullName,
        st.section.label,
        ...results.subjects.flatMap((s) =>
          st.subjectIds.includes(s.subjectId)
            ? [markText(st.marks[s.subjectId], ''), s.maxMarks, st.subjectRanks[s.subjectId] ?? '']
            : ['', '', ''],
        ),
        st.total,
        st.maxTotal,
        st.examRank,
        st.percentage,
      ]),
    ),
  ];
  return csvResponse(lines, `${results.exam.name}-results`);
}
