/**
 * /evaluation/progress-reports/section?sectionId=&academicYearId=&from=&to=: the progress reports
 * of a whole section in one PDF (backend ADR-0042).
 */
import { apiDownload } from '../../../../../lib/api';
import { reportQuery } from '../query';

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const query = reportQuery(params);
  for (const name of ['sectionId', 'academicYearId']) query.set(name, params.get(name) ?? '');
  return apiDownload(`/progress-reports?${query}`);
}
