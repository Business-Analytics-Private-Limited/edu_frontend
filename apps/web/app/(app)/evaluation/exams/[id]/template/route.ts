/**
 * /evaluation/exams/:id/template?sectionId=: a CSV to fill in Excel and upload (backend ADR-0035).
 * Columns: admissionNo, name, section (name and section are only there to help, and ignored on
 * upload), then one column per subject code. One row per student of the exam that the user may
 * see (or of one section), with the marks already entered, so the file can also fix marks.
 * A subject the student's section doesn't have is "-" (the upload leaves it as it is).
 */
import { api } from '../../../../../../lib/api';
import { csvLine, csvResponse } from '../../../../../../lib/csv';
import { markText } from '../../../../../../lib/marks';
import type { ExamResults } from '../../../../../../lib/types';

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sectionId = new URL(request.url).searchParams.get('sectionId');
  const results = await api<ExamResults>(
    `/exams/${id}/results${sectionId ? `?sectionId=${encodeURIComponent(sectionId)}` : ''}`,
  );
  const students = [...results.students].sort(
    (a, b) =>
      a.section.label.localeCompare(b.section.label) ||
      (a.rollNo ?? '~').localeCompare(b.rollNo ?? '~', undefined, { numeric: true }) ||
      a.fullName.localeCompare(b.fullName),
  );
  const lines = [
    csvLine(['admissionNo', 'name', 'section', ...results.subjects.map((s) => s.code)]),
    ...students.map((s) =>
      csvLine([
        s.admissionNo,
        s.fullName,
        s.section.label,
        // "-" = not a subject of the student's section (left as it is on upload).
        ...results.subjects.map((sub) =>
          s.subjectIds.includes(sub.subjectId) ? markText(s.marks[sub.subjectId], '') : '-',
        ),
      ]),
    ),
  ];
  return csvResponse(lines, `${results.exam.name}-marks`);
}
