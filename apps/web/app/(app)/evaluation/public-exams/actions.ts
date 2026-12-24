'use server';
/**
 * Public exam actions (backend ADR-0042): the exams with their papers, uploading a sheet of
 * results, deleting a result.
 */
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { api, errorMessage } from '../../../../lib/api';
import { readCsv } from '../../../../lib/csv';
import { flash } from '../../../../lib/flash';
import type { FormState, PublicResultsUpload } from '../../../../lib/types';

const TYPES = '/evaluation/public-exams/types';

function text(form: FormData, name: string): string | undefined {
  const value = form.get(name);
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined;
}

/** The papers, typed one per line: "code, name, maximum", e.g. "M1A, Maths 1A, 75". */
function readPapers(raw: string | undefined) {
  const problems: string[] = [];
  const papers = (raw ?? '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [code, name, max] = line.split(',').map((p) => p.trim());
      const maxMarks = Number(max);
      if (!code || !name || !(maxMarks > 0)) problems.push(`"${line}"`);
      return { code, name, maxMarks };
    });
  if (papers.length === 0) return { error: 'Give at least one paper' };
  if (problems.length > 0)
    return { error: `Write each paper as "code, name, maximum": check ${problems.join('; ')}` };
  return { papers };
}

/** Jr / Sr IPE, betterment, JEE, EAMCET and NEET, those that aren't there yet. */
export async function addUsualPublicExams(): Promise<FormState> {
  let result: { added: string[] };
  try {
    result = await api('/public-exam-types/usual', { method: 'POST' });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  revalidatePath(TYPES);
  return {
    success: result.added.length
      ? `Added ${result.added.join(', ')}. Check the maximum marks of each: boards change them.`
      : 'They are all here already',
  };
}

export async function savePublicExamType(
  id: string | null,
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const { papers, error } = readPapers(text(form, 'papers'));
  if (error) return { error };
  try {
    await api(id ? `/public-exam-types/${id}` : '/public-exam-types', {
      method: id ? 'PATCH' : 'POST',
      body: {
        name: text(form, 'name'),
        code: id ? undefined : text(form, 'code'), // the code stays: old sheets may use it
        stage: text(form, 'stage'),
        papers,
      },
    });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  revalidatePath(TYPES);
  return { success: id ? 'Exam saved' : 'Exam added' };
}

export async function setPublicExamTypeActive(id: string, isActive: boolean): Promise<FormState> {
  try {
    await api(`/public-exam-types/${id}`, { method: 'PATCH', body: { isActive } });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  revalidatePath(TYPES);
  return { success: isActive ? 'Switched on' : 'Switched off: no longer offered for uploads' };
}

export async function deletePublicExamType(id: string): Promise<FormState> {
  try {
    await api(`/public-exam-types/${id}`, { method: 'DELETE' });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  revalidatePath(TYPES);
  return { success: 'Exam deleted' };
}

/** "Row 3 (201602): reason; reason · Row 4: …" for the first rows left out. */
function describe(excluded: PublicResultsUpload['excluded']): string {
  const shown = excluded
    .slice(0, 12)
    .map(
      (e) => `Row ${e.row}${e.admissionNo ? ` (${e.admissionNo})` : ''}: ${e.reasons.join('; ')}`,
    )
    .join(' · ');
  return excluded.length > 12 ? `${shown} · and ${excluded.length - 12} more` : shown;
}

/** "Check the file" (intent=check) or "Upload results" (intent=upload). */
export async function uploadPublicResults(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const file = form.get('file');
  if (!(file instanceof File) || file.size === 0) return { error: 'Choose a CSV file' };
  if (file.size > 5_000_000) return { error: 'The file is too big (5 MB at most)' };
  const rows = readCsv(await file.text());
  if (rows.length === 0) return { error: 'The file has no rows under its header' };
  if (rows.length > 5000) return { error: 'At most 5000 rows per file; split the file' };
  const dryRun = form.get('intent') !== 'upload';
  const [typeId, academicYearId] = [text(form, 'typeId'), text(form, 'academicYearId')];

  let result: PublicResultsUpload;
  try {
    result = await api('/public-exam-results/upload', {
      method: 'POST',
      body: { typeId, academicYearId, dryRun, fileName: file.name.slice(0, 200), rows },
    });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  const columns = `${result.papers.length ? `Papers found: ${result.papers.join(', ')}.` : 'No paper columns found.'}${
    result.unknownColumns.length ? ` Ignored columns: ${result.unknownColumns.join(', ')}.` : ''
  }`;
  const left = result.excluded.length
    ? ` ${result.excluded.length} row(s) left out: ${describe(result.excluded)}`
    : '';
  if (result.readyRows === 0)
    return { error: `Read ${result.totalRows} row(s): none can be saved. ${columns}${left}` };
  if (dryRun)
    return {
      success: `Checked ${result.totalRows} row(s): ${result.readyRows} can be saved, nothing saved yet. ${columns} Click "Upload results" to save them.${left}`,
    };
  revalidatePath('/evaluation/public-exams');
  const saved = `Saved ${result.saved} result(s)${result.replaced ? `, ${result.replaced} of them replaced an earlier one` : ''}.`;
  // With rows left out the page stays, so their reasons can be read.
  if (left) return { success: `${saved}${left}` };
  await flash(saved);
  redirect(`/evaluation/public-exams?typeId=${typeId}&academicYearId=${academicYearId}`);
}

export async function deletePublicResult(id: string): Promise<FormState> {
  try {
    await api(`/public-exam-results/${id}`, { method: 'DELETE' });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  revalidatePath('/evaluation/public-exams');
  return { success: 'Result deleted' };
}
