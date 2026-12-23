/**
 * /evaluation/public-exams/types/:id/template: a sample CSV for one public exam, with a column for
 * each of its papers (backend ADR-0042). Only the headings, so no made-up result is uploaded.
 */
import { api } from '../../../../../../../lib/api';
import { csvLine, csvResponse } from '../../../../../../../lib/csv';
import type { PublicExamType } from '../../../../../../../lib/types';

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const type = (await api<PublicExamType[]>('/public-exam-types')).find((t) => t.id === id);
  if (!type) return new Response('Not found', { status: 404 });
  const numbers = type.stage === 'ENTRANCE' ? ['Application No'] : [];
  const ranks = type.stage === 'ENTRANCE' ? ['Rank', 'Category Rank', 'Category'] : ['Grade'];
  const headings = [
    'Admission No',
    'Hall Ticket',
    ...numbers,
    ...type.papers.map((p) => p.name),
    'Total',
    'Out Of',
    'Percentage',
    ...ranks,
    'Result',
  ];
  return csvResponse([csvLine(headings)], `${type.code}-results`);
}
