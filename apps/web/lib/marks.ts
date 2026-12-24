/** How a mark is written on screens and in CSV files: 78, AB (absent), EX (exempt). */
import type { MarkCell } from './types';

export function markText(cell: MarkCell | undefined, empty = '—'): string {
  if (!cell) return empty;
  if (cell.status === 'ABSENT') return 'AB';
  if (cell.status === 'EXEMPT') return 'EX';
  return String(cell.marks ?? empty);
}

/**
 * A mark to show in red: absent, or below the pass marks. With internal exams the API says it
 * (`failed`), because each part has its own pass marks (backend ADR-0043).
 */
export function isLow(
  cell: { status: MarkCell['status'] | null; marks: number | null; failed?: boolean } | undefined,
  passMarks: number | null,
): boolean {
  if (!cell || passMarks === null) return false;
  if (cell.failed !== undefined) return cell.failed;
  return cell.status === 'ABSENT' || (cell.status === 'PRESENT' && (cell.marks ?? 0) < passMarks);
}
