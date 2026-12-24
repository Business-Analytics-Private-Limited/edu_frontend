/**
 * /evaluation/progress-reports/:studentId/pdf?from=&to=&examTypeIds=: a student's progress report
 * as a PDF (backend ADR-0042). The token stays on the server; the PDF is passed through.
 */
import { apiDownload } from '../../../../../../lib/api';
import { reportQuery } from '../../query';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ studentId: string }> },
) {
  const { studentId } = await params;
  const query = reportQuery(new URL(request.url).searchParams);
  return apiDownload(`/progress-reports/${studentId}/pdf?${query}`);
}
