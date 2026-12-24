/** /evaluation/exams/:id/consolidated-report-cards/:studentId?from=&to=: one student's (ADR-0043). */
import { apiDownload } from '../../../../../../../lib/api';
import { reportQuery } from '../../../../progress-reports/query';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string; studentId: string }> },
) {
  const { id, studentId } = await params;
  const query = reportQuery(new URL(request.url).searchParams);
  return apiDownload(`/exams/${id}/consolidated-report-cards/${studentId}?${query}`);
}
