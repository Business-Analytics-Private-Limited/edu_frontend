/**
 * /evaluation/exams/:id/edit: change an open exam (backend ADR-0035, PATCH /exams/:id): its type,
 * name, dates and subjects (maximum and pass marks, date, portion, syllabus chapters). Where the
 * exam is held and the part of the structure it is for can't change; delete and create the exam
 * again for that. The API replaces the subject list: a subject with marks can't be unticked and its
 * maximum can't go below a mark already entered, and it says so when the form is saved.
 * The subjects offered are the exam's own (ticked) and the part's other subjects (unticked), as on
 * New exam, and so are the exams it is made of (exam-parts.tsx); someone who may change exams but not create them sees only the exam's own subjects.
 */
import {
  ActionForm,
  Checkbox,
  EmptyState,
  Field,
  Input,
  PageHeader,
  Select,
} from '@eduplatform/ui';
import { Lock } from 'lucide-react';
import { api } from '../../../../../../lib/api';
import { canAt, getMe } from '../../../../../../lib/me';
import type { ExamDetail, ExamSubjectOptions, ExamType } from '../../../../../../lib/types';
import { updateExam } from '../../../actions';
import { ExamParts } from '../../../exam-parts';
import { SubjectTable } from '../../../subject-table';

export default async function EditExamPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await getMe();
  const back = { href: `/evaluation/exams/${id}`, label: 'Back to the exam' };
  const [exam, types] = await Promise.all([
    api<ExamDetail>(`/exams/${id}`),
    api<ExamType[]>('/exam-types'),
  ]);
  const place = { branchId: exam.branch?.id };

  if (exam.status === 'LOCKED' || !canAt(me, 'evaluation.exam.update', place)) {
    return (
      <>
        <PageHeader back={back} title={`Edit ${exam.name}`} />
        <EmptyState
          icon={<Lock />}
          title={exam.status === 'LOCKED' ? 'This exam is locked' : 'You may not change this exam'}
          description={
            exam.status === 'LOCKED'
              ? 'Unlock it on the exam page first, then change it.'
              : 'Ask an administrator to change it.'
          }
        />
      </>
    );
  }

  // The part's other subjects, to add (the same list New exam offers).
  const options = canAt(me, 'evaluation.exam.create', place)
    ? await api<ExamSubjectOptions>(
        `/exams/subject-options?${new URLSearchParams({
          classId: exam.appliesTo.classId,
          ...(exam.branch && { branchId: exam.branch.id }),
        })}`,
      )
    : null;
  const inExam = new Set(exam.subjects.map((s) => s.subjectId));
  const offered = new Map(
    [...(options?.subjects ?? []), ...(options?.otherSubjects ?? [])].map((s) => [s.id, s]),
  );
  // Chapters to tick: those in use now plus any the exam already ticked (maybe switched off since).
  const chaptersOf = (subjectId: string, ticked: { id: string; name: string }[]) => {
    const inUse = offered.get(subjectId)?.chapters ?? [];
    return [...inUse, ...ticked.filter((c) => !inUse.some((u) => u.id === c.id))];
  };
  const examRows = exam.subjects.map((s) => ({
    id: s.subjectId,
    code: s.code,
    name: s.name,
    ticked: true,
    chapters: chaptersOf(s.subjectId, s.chapters),
    maxMarks: s.maxMarks,
    passMarks: s.passMarks,
    examDate: s.examDate,
    portion: s.portion,
    chapterIds: s.chapters.map((c) => c.id),
  }));
  const partRows = (options?.subjects ?? [])
    .filter((s) => !inExam.has(s.id))
    .map((s) => ({
      ...s,
      ticked: false,
      where:
        s.sections < (options?.sections ?? 0)
          ? `${s.sections} of ${options?.sections} sections: ${s.attachedTo.join(', ')}`
          : undefined,
    }));
  const otherRows = (options?.otherSubjects ?? [])
    .filter((s) => !inExam.has(s.id))
    .map((s) => ({ ...s, ticked: false }));
  // A switched-off type stays selectable for the exam that already has it.
  const typeChoices = types.filter((t) => t.isActive || t.id === exam.examType.id);

  return (
    <>
      <PageHeader
        back={back}
        title={`Edit ${exam.name}`}
        description={`${exam.academicYear.name} · ${exam.appliesTo.label} · ${
          exam.branch?.name ?? 'Every branch'
        }. Where the exam is held can't change. The grades are changed on the exam's page.`}
      />
      <ActionForm
        action={updateExam.bind(null, id)}
        submitLabel="Save exam"
        className="max-w-4xl gap-6"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Exam type *" htmlFor="examTypeId">
            <Select
              id="examTypeId"
              name="examTypeId"
              required
              defaultValue={exam.examType.id}
              className="w-full"
            >
              {typeChoices.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.code}){t.isActive ? '' : ' · switched off'}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Exam name *" htmlFor="examName" hint="Unique in the academic year">
            <Input id="examName" name="name" required maxLength={150} defaultValue={exam.name} />
          </Field>
          <Field label="Starts on *" htmlFor="startsOn">
            <Input
              id="startsOn"
              name="startsOn"
              type="date"
              required
              defaultValue={exam.startsOn}
            />
          </Field>
          <Field label="Ends on *" htmlFor="endsOn">
            <Input id="endsOn" name="endsOn" type="date" required defaultValue={exam.endsOn} />
          </Field>
          <div className="sm:col-span-2">
            <Checkbox
              name="negativeMarks"
              defaultChecked={exam.negativeMarks}
              label="Negative marks"
              description="Marks may go below zero, down to minus the maximum. Can't be switched off while a mark below zero is entered."
            />
          </div>
        </div>

        <div className="grid gap-2">
          <h2 className="text-base font-semibold">Subjects and marks</h2>
          <p className="text-sm text-muted-foreground">
            Untick a subject to take it out of the exam (only while it has no marks). A maximum
            can&apos;t go below a mark already entered.
          </p>
          <SubjectTable rows={examRows} />
          {partRows.length > 0 && (
            <details className="rounded-xl border p-3">
              <summary className="cursor-pointer text-sm font-medium">
                Add subjects of {exam.appliesTo.label} ({partRows.length})
              </summary>
              <div className="mt-3">
                <SubjectTable rows={partRows} />
              </div>
            </details>
          )}
          {otherRows.length > 0 && (
            <details className="rounded-xl border p-3">
              <summary className="cursor-pointer text-sm font-medium">
                Other subjects ({otherRows.length}): not attached to this class; if ticked, for
                every section
              </summary>
              <div className="mt-3">
                <SubjectTable rows={otherRows} />
              </div>
            </details>
          )}
        </div>
        <ExamParts
          classId={exam.appliesTo.classId}
          branchId={exam.branch?.id}
          academicYearId={exam.academicYear.id}
          exam={exam}
        />
      </ActionForm>
    </>
  );
}
