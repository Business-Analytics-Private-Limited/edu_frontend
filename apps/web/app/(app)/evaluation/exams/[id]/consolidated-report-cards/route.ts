/**
 * /evaluation/exams/:id/consolidated-report-cards?sectionId=&branchId=&from=&to=: consolidated
 * report cards in one PDF (backend ADR-0043), a page per student. With from / to only the exams
 * of that period count.
 */
import { apiDownload } from '../../../../../../lib/api';

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const from = new URL(request.url).searchParams;
  const query = new URLSearchParams();
  for (const key of ['sectionId', 'branchId', 'from', 'to']) {
    const value = from.get(key);
    if (value) query.set(key, value);
  }
  return apiDownload(`/exams/${id}/consolidated-report-cards?${query}`);
}
