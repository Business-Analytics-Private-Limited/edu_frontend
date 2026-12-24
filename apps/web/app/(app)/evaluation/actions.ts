'use server';
/**
 * Evaluation actions (backend ADR-0035): exam types, exams, marks by hand and by CSV upload.
 * Each one calls the API and says what happened ({ success } or { error }).
 */
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { api, apiUpload, errorMessage } from '../../../lib/api';
import { readCsv } from '../../../lib/csv';
import { flash } from '../../../lib/flash';
import type { FormState, MarksUploadResult } from '../../../lib/types';

function text(form: FormData, name: string): string | undefined {
  const value = form.get(name);
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined;
}

// --- Exam types ----------------------------------------------------------------------------------

export async function createExamType(_previous: FormState, form: FormData): Promise<FormState> {
  try {
    await api('/exam-types', {
      method: 'POST',
      body: {
        name: text(form, 'name'),
        code: text(form, 'code'),
        description: text(form, 'description'),
        negativeMarks: form.get('negativeMarks') === 'on',
      },
    });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  revalidatePath('/evaluation/exam-types');
  return { success: 'Exam type added: open it to set its subjects' };
}

/**
 * The exam type page: name, code, description, negative marks and its pattern (backend
 * ADR-0041), the subjects a new exam of the type starts with. The subject rows are the same as
 * the exam forms' (subject-table.tsx); an untouched list is sent as it is, an empty one clears it.
 */
export async function updateExamType(
  id: string,
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const subjects = form
    .getAll('subject')
    .map(String)
    .map((subjectId) => ({
      subjectId,
      maxMarks: Number(text(form, `max_${subjectId}`)),
      passMarks:
        text(form, `pass_${subjectId}`) === undefined
          ? null
          : Number(text(form, `pass_${subjectId}`)),
    }));
  if (subjects.some((s) => !Number.isFinite(s.maxMarks) || Number.isNaN(s.passMarks))) {
    return { error: 'Give the maximum marks (and pass marks, if any) of every ticked subject' };
  }
  try {
    await api(`/exam-types/${id}`, {
      method: 'PATCH',
      body: {
        name: text(form, 'name'),
        code: text(form, 'code'),
        description: text(form, 'description') ?? '',
        negativeMarks: form.get('negativeMarks') === 'on',
        subjects,
      },
    });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  revalidatePath('/evaluation/exam-types');
  revalidatePath(`/evaluation/exam-types/${id}`);
  return {
    success: subjects.length
      ? `Exam type saved: new exams start with ${subjects.length} subject(s)`
      : 'Exam type saved (no subjects: each new exam chooses its own)',
  };
}

export async function setExamTypeActive(id: string, isActive: boolean): Promise<FormState> {
  try {
    await api(`/exam-types/${id}`, { method: 'PATCH', body: { isActive } });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  revalidatePath('/evaluation/exam-types');
  return { success: isActive ? 'Switched on' : 'Switched off: no longer offered for new exams' };
}

export async function deleteExamType(id: string): Promise<FormState> {
  try {
    await api(`/exam-types/${id}`, { method: 'DELETE' });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  revalidatePath('/evaluation/exam-types');
  return { success: 'Exam type deleted' };
}

// --- Exams ---------------------------------------------------------------------------------------

/**
 * The subject rows of the New exam and Edit exam forms (subject-table.tsx): subject (ticked),
 * max_<id>, pass_<id>, date_<id>, portion_<id>, chapter_<id>. Returns an error message when the
 * rows can't be sent.
 */
function readSubjects(form: FormData) {
  const subjects = form
    .getAll('subject')
    .map(String)
    .map((id) => ({
      subjectId: id,
      maxMarks: Number(text(form, `max_${id}`)),
      // An empty box = no pass mark: marks and ranks only (backend ADR-0041).
      passMarks: text(form, `pass_${id}`) === undefined ? null : Number(text(form, `pass_${id}`)),
      examDate: text(form, `date_${id}`),
      portion: text(form, `portion_${id}`),
      // Ticked syllabus chapters of this subject (ADR-0037).
      chapterIds: form.getAll(`chapter_${id}`).map(String),
    }));
  if (subjects.length === 0) return { error: 'Tick at least one subject' };
  const bad = subjects.find(
    (s) => !Number.isFinite(s.maxMarks) || (s.passMarks !== null && !Number.isFinite(s.passMarks)),
  );
  if (bad)
    return { error: 'Give the maximum marks (and pass marks, if any) of every ticked subject' };
  return { subjects };
}

/**
 * The exams an exam takes in (exam-parts.tsx, backend ADR-0043): ticked internal exams, and ticked
 * exams of the consolidated card with their weight. Only the parts the form showed are sent, so
 * nothing is removed by a form without them.
 */
function readParts(form: FormData) {
  const consolidatedExams = form
    .getAll('consolidatedExam')
    .map(String)
    .map((examId) => ({ examId, weight: Number(text(form, `weight_${examId}`)) }));
  return {
    ...(form.has('showsInternal') && {
      internalExamIds: form.getAll('internalExam').map(String),
    }),
    ...(form.has('showsConsolidated') && { consolidatedExams }),
  };
}

/** The New exam form. */
export async function createExam(_previous: FormState, form: FormData): Promise<FormState> {
  const { subjects, error } = readSubjects(form);
  if (error) return { error };

  let created: { id: string; name: string; sections: number };
  try {
    created = await api('/exams', {
      method: 'POST',
      body: {
        examTypeId: text(form, 'examTypeId'),
        academicYearId: text(form, 'academicYearId'),
        name: text(form, 'name'),
        classId: text(form, 'classId'),
        branchId: text(form, 'branchId'),
        startsOn: text(form, 'startsOn'),
        endsOn: text(form, 'endsOn'),
        gradingSchemeId: text(form, 'gradingSchemeId'),
        negativeMarks: form.get('negativeMarks') === 'on',
        subjects,
        ...readParts(form),
      },
    });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  revalidatePath('/evaluation');
  await flash(`Exam created for ${created.sections} section(s)`);
  redirect(`/evaluation/exams/${created.id}`);
}

/**
 * The Edit exam form: type, name, dates and the subjects (the API replaces the list; a subject
 * with marks can't be removed and its maximum can't go below a mark entered). The grades are
 * changed on the exam's page.
 */
export async function updateExam(
  id: string,
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const { subjects, error } = readSubjects(form);
  if (error) return { error };
  try {
    await api(`/exams/${id}`, {
      method: 'PATCH',
      body: {
        examTypeId: text(form, 'examTypeId'),
        name: text(form, 'name'),
        startsOn: text(form, 'startsOn'),
        endsOn: text(form, 'endsOn'),
        negativeMarks: form.get('negativeMarks') === 'on',
        subjects,
        ...readParts(form),
      },
    });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  revalidatePath('/evaluation');
  revalidatePath(`/evaluation/exams/${id}`);
  await flash('Exam saved');
  redirect(`/evaluation/exams/${id}`);
}

export async function setExamLocked(id: string, locked: boolean): Promise<FormState> {
  try {
    await api(`/exams/${id}/${locked ? 'lock' : 'unlock'}`, { method: 'POST' });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  revalidatePath(`/evaluation/exams/${id}`);
  revalidatePath('/evaluation');
  return {
    success: locked
      ? 'Locked: no more marks can be entered'
      : 'Unlocked: marks can be entered again',
  };
}

export async function deleteExam(id: string): Promise<FormState> {
  try {
    await api(`/exams/${id}`, { method: 'DELETE' });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  revalidatePath('/evaluation');
  await flash('Exam deleted');
  redirect('/evaluation');
}

// --- Marks ---------------------------------------------------------------------------------------

/**
 * A section's grid. Each cell is m_<studentId>_<subjectId> (a number, AB, EX or blank) and its
 * value when the page opened is o_<studentId>_<subjectId>: a cell emptied by the user is cleared.
 */
export async function saveMarks(
  examId: string,
  sectionId: string,
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const entries: { studentId: string; subjectId: string; status: string; marks?: number }[] = [];
  const problems: string[] = [];
  for (const [name, raw] of form.entries()) {
    if (!name.startsWith('m_') || typeof raw !== 'string') continue;
    const [, studentId, subjectId] = name.split('_');
    const value = raw.trim().toUpperCase();
    const before = String(form.get(`o_${studentId}_${subjectId}`) ?? '');
    if (value === before.toUpperCase()) continue; // unchanged
    if (value === '') entries.push({ studentId, subjectId, status: 'CLEAR' });
    else if (value === 'AB' || value === 'A')
      entries.push({ studentId, subjectId, status: 'ABSENT' });
    else if (value === 'EX') entries.push({ studentId, subjectId, status: 'EXEMPT' });
    // A mark below zero only in an exam with negative marks; the API checks (ADR-0041).
    else if (/^-?\d+(\.\d{1,2})?$/.test(value))
      entries.push({ studentId, subjectId, status: 'PRESENT', marks: Number(value) });
    else problems.push(`"${raw.trim()}" is not a mark`);
  }
  if (problems.length > 0)
    return { error: `${[...new Set(problems)].join('; ')} (use a number, AB or EX)` };
  if (entries.length === 0) return { success: 'Nothing changed' };
  let result: { saved: number; cleared: number };
  try {
    result = await api(`/exams/${examId}/marks`, { method: 'PUT', body: { sectionId, entries } });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  revalidatePath(`/evaluation/exams/${examId}`);
  return {
    success: `Saved ${result.saved} mark(s)${result.cleared ? `, cleared ${result.cleared}` : ''}`,
  };
}

/** A section's remarks (backend ADR-0043): r_<studentId>; an emptied one is removed. */
export async function saveRemarks(
  examId: string,
  sectionId: string,
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const entries = [...form.entries()]
    .filter(([name]) => name.startsWith('r_'))
    .map(([name, remark]) => ({ studentId: name.slice(2), remark: String(remark).trim() }))
    // Only what changed (o_ = the remark when the page opened).
    .filter((e) => e.remark !== String(form.get(`o_${e.studentId}`) ?? ''));
  if (entries.length === 0) return { success: 'Nothing changed' };
  let result: { saved: number; removed: number };
  try {
    result = await api(`/exams/${examId}/remarks`, { method: 'PUT', body: { sectionId, entries } });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  revalidatePath(`/evaluation/exams/${examId}/remarks`);
  return {
    success: `Saved ${result.saved} remark(s)${result.removed ? `, removed ${result.removed}` : ''}`,
  };
}

/** "Row 3: reason; reason · Row 4: …" for the first rows left out. */
function describe(excluded: MarksUploadResult['excluded']): string {
  const shown = excluded
    .slice(0, 12)
    .map(
      (e) => `Row ${e.row}${e.admissionNo ? ` (${e.admissionNo})` : ''}: ${e.reasons.join('; ')}`,
    )
    .join(' · ');
  return excluded.length > 12 ? `${shown} · and ${excluded.length - 12} more` : shown;
}

/** "Check the file" (intent=check) or "Upload marks" (intent=upload). */
export async function uploadMarks(
  examId: string,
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

  let result: MarksUploadResult;
  try {
    result = await api(`/exams/${examId}/marks/upload`, {
      method: 'POST',
      body: { dryRun, fileName: file.name, rows },
    });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  const columns = `Subjects found: ${result.subjects.join(', ')}.${
    result.unknownColumns.length ? ` Ignored columns: ${result.unknownColumns.join(', ')}.` : ''
  }`;
  const left = result.excluded.length
    ? ` ${result.excluded.length} row(s) left out: ${describe(result.excluded)}`
    : '';
  if (dryRun) {
    if (result.readyRows === 0)
      return { error: `Checked ${result.totalRows} row(s): none can be saved. ${columns}${left}` };
    return {
      success: `Checked ${result.totalRows} row(s): ${result.readyRows} can be saved (${result.marksToSave} marks), nothing saved yet. ${columns} Click "Upload marks" to save them.${left}`,
    };
  }
  if (!result.upload) return { error: `Nothing was saved. ${left}` };
  revalidatePath(`/evaluation/exams/${examId}`);
  await flash(
    `${result.upload.code}: saved marks of ${result.readyRows} student(s)${result.excluded.length ? `, ${result.excluded.length} row(s) left out` : ''}`,
  );
  redirect(`/evaluation/uploads/${result.upload.id}`);
}

// --- Part 2 (ADR-0037): grades, report cards ----------------------------------------------------

/** The grades an exam uses: a scheme id, or "" for the organization's default. */
export async function setExamScheme(
  examId: string,
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  try {
    await api(`/exams/${examId}`, {
      method: 'PATCH',
      body: { gradingSchemeId: text(form, 'gradingSchemeId') ?? null },
    });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  revalidatePath(`/evaluation/exams/${examId}`);
  return { success: 'Grades changed' };
}

/**
 * The bands of a grading scheme, typed one per line: "grade, from %, grade point, remark", e.g.
 * "A+, 90, 10, Outstanding". Grade point and remark are optional.
 */
function readBands(raw: string | undefined) {
  const problems: string[] = [];
  const bands = (raw ?? '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, i) => {
      const [grade, from, point, ...remark] = line.split(',').map((p) => p.trim());
      const minPercentage = Number(from);
      const gradePoint = point ? Number(point) : undefined;
      if (!grade || !Number.isFinite(minPercentage) || (point && !Number.isFinite(gradePoint))) {
        problems.push(`line ${i + 1} ("${line}")`);
      }
      return { grade, minPercentage, gradePoint, remark: remark.join(', ') || undefined };
    });
  return { bands, problems };
}

export async function saveGradingScheme(
  id: string | null,
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const { bands, problems } = readBands(text(form, 'bands'));
  if (problems.length > 0)
    return {
      error: `Write each grade as "grade, from %, grade point, remark": check ${problems.join(', ')}`,
    };
  if (bands.length < 2) return { error: 'Give at least two grades, one of them from 0 %' };
  try {
    await api(id ? `/grading-schemes/${id}` : '/grading-schemes', {
      method: id ? 'PATCH' : 'POST',
      body: {
        name: text(form, 'name'),
        isDefault: form.get('isDefault') === 'on' ? true : undefined,
        bands,
      },
    });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  revalidatePath('/evaluation/grading');
  if (id) return { success: 'Grading scheme saved' };
  await flash('Grading scheme added');
  redirect('/evaluation/grading');
}

export async function makeSchemeDefault(id: string): Promise<FormState> {
  try {
    await api(`/grading-schemes/${id}`, { method: 'PATCH', body: { isDefault: true } });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  revalidatePath('/evaluation/grading');
  return { success: 'Now the default: exams without their own scheme use it' };
}

export async function deleteGradingScheme(id: string): Promise<FormState> {
  try {
    await api(`/grading-schemes/${id}`, { method: 'DELETE' });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  revalidatePath('/evaluation/grading');
  return { success: 'Grading scheme deleted' };
}

export async function saveReportCardSettings(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const signatures = (text(form, 'signatureLabels') ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (signatures.length > 4) return { error: 'At most four signatures' };
  try {
    await api('/report-card-settings', {
      method: 'PUT',
      body: {
        title: text(form, 'title'),
        headerLine: text(form, 'headerLine') ?? '',
        footerNote: text(form, 'footerNote') ?? '',
        signatureLabels: signatures,
        primaryColor: text(form, 'primaryColor') ?? '',
        watermark: form.get('watermark') === 'on',
      },
    });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  revalidatePath('/evaluation/report-cards');
  return { success: 'Report card settings saved' };
}

export async function uploadLogo(_previous: FormState, form: FormData): Promise<FormState> {
  const file = form.get('file');
  if (!(file instanceof File) || file.size === 0) return { error: 'Choose a PNG or JPG file' };
  const upload = new FormData();
  upload.set('file', file);
  try {
    await apiUpload('/report-card-settings/logo', upload, 'PUT');
  } catch (error) {
    return { error: errorMessage(error) };
  }
  revalidatePath('/evaluation/report-cards');
  return { success: 'Logo saved: it appears on every report card' };
}

export async function removeLogo(): Promise<FormState> {
  try {
    await api('/report-card-settings/logo', { method: 'DELETE' });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  revalidatePath('/evaluation/report-cards');
  return { success: 'Logo removed' };
}

/** The principal's signature or the stamp of one branch (backend ADR-0043). */
export async function uploadBranchImage(
  branchId: string,
  image: 'signature' | 'stamp',
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const file = form.get('file');
  if (!(file instanceof File) || file.size === 0) return { error: 'Choose a PNG or JPG file' };
  const upload = new FormData();
  upload.set('file', file);
  try {
    await apiUpload(`/report-card-settings/branches/${branchId}/${image}`, upload, 'PUT');
  } catch (error) {
    return { error: errorMessage(error) };
  }
  revalidatePath('/evaluation/report-cards');
  return { success: `The ${image} is saved: it is printed on this branch's report cards` };
}

export async function removeBranchImage(
  branchId: string,
  image: 'signature' | 'stamp',
): Promise<FormState> {
  try {
    await api(`/report-card-settings/branches/${branchId}/${image}`, { method: 'DELETE' });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  revalidatePath('/evaluation/report-cards');
  return { success: `The ${image} is removed` };
}
