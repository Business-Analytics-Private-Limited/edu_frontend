/** How a mark is written on screens and in CSV files: 78, AB (absent), EX (exempt). */
import type { MarkCell } from './types';

export function markText(cell: MarkCell | undefined, empty = '—'): string {
  if (!cell) return empty;
  if (cell.status === 'ABSENT') return 'AB';
  if (cell.status === 'EXEMPT') return 'EX';
  return String(cell.marks ?? empty);
}
