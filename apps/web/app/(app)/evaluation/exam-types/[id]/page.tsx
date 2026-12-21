/**
 * /evaluation/exam-types/:id: an exam type's name, code and pattern (backend ADR-0041): the
 * subjects a new exam of the type starts with, their maximum and pass marks, and whether marks
 * may go below zero. For an intermediate college, e.g. MAINS = Physics, Chemistry, Maths, 100
 * each, negative marks, no pass marks; IPE = English 100 / 35, Maths A 75 / 27 .... Changing the
 * pattern doesn't change exams made before. Needs "evaluation.settings.update".
 */
import { ActionForm, Card, CardContent, Checkbox, Field, Input, PageHeader } from '@eduplatform/ui';
import { notFound } from 'next/navigation';
import { api } from '../../../../../lib/api';
import { canAt, getMe } from '../../../../../lib/me';
import type { ExamType, SubjectListItem } from '../../../../../lib/types';
import { updateExamType } from '../../actions';
import { SubjectTable } from '../../subject-table';

export default async function ExamTypePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await getMe();
  const [types, subjects] = await Promise.all([
    api<ExamType[]>('/exam-types'),
    api<SubjectListItem[]>('/subjects'),
  ]);
  const type = types.find((t) => t.id === id);
  if (!type) notFound();
  const canChange = canAt(me, 'evaluation.settings.update', {});
  const inPattern = new Map(type.subjects.map((s) => [s.subjectId, s]));
  // The pattern's subjects first, in its order, then the other subjects in use.
  const rows = [
    ...type.subjects.map((p) => ({
      id: p.subjectId,
      code: p.code,
      name: p.name,
      ticked: true,
      chapters: [],
      maxMarks: p.maxMarks,
      passMarks: p.passMarks,
    })),
    ...subjects
      .filter((s) => s.isActive && !inPattern.has(s.id))
      .map((s) => ({ id: s.id, code: s.code, name: s.name, ticked: false, chapters: [] })),
  ];

  return (
    <>
      <PageHeader
        back={{ href: '/evaluation/exam-types', label: 'Back to exam types' }}
        title={`${type.name} (${type.code})`}
        description="Its usual subjects: a new exam of this type starts with them, so creating it takes one step."
      />
      <Card className="max-w-4xl">
        <CardContent className="pt-6">
          {canChange ? (
            <ActionForm
              action={updateExamType.bind(null, type.id)}
              submitLabel="Save exam type"
              className="gap-6"
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Name *" htmlFor="typeName">
                  <Input
                    id="typeName"
                    name="name"
                    required
                    maxLength={100}
                    defaultValue={type.name}
                  />
                </Field>
                <Field label="Code *" htmlFor="typeCode">
                  <Input
                    id="typeCode"
                    name="code"
                    required
                    maxLength={20}
                    pattern="[A-Za-z0-9_\-]+"
                    title="Letters, digits, _ and - only"
                    defaultValue={type.code}
                  />
                </Field>
                <Field label="Description" htmlFor="typeDescription" className="sm:col-span-2">
                  <Input
                    id="typeDescription"
                    name="description"
                    maxLength={300}
                    defaultValue={type.description ?? ''}
                  />
                </Field>
                <div className="sm:col-span-2">
                  <Checkbox
                    name="negativeMarks"
                    defaultChecked={type.negativeMarks}
                    label="Negative marks"
                    description="Marks may go below zero, as in JEE Main and Advanced. New exams of this type copy it."
                  />
                </div>
              </div>
              <div className="grid gap-2">
                <h2 className="text-base font-semibold">Subjects of a new exam</h2>
                <p className="text-sm text-muted-foreground">
                  Tick the usual subjects with their maximum marks. Leave the pass marks empty for
                  exams without pass or fail (JEE, EAMCET, NEET): their results show marks and ranks
                  only. A new exam keeps only the subjects its classes have, and they can still be
                  changed there.
                </p>
                <SubjectTable rows={rows} marksOnly />
              </div>
            </ActionForm>
          ) : (
            <p className="text-sm text-muted-foreground">
              {type.subjects.length
                ? type.subjects
                    .map(
                      (s) =>
                        `${s.name}: max ${s.maxMarks}${s.passMarks === null ? '' : `, pass ${s.passMarks}`}`,
                    )
                    .join(' · ')
                : 'No usual subjects: each new exam chooses its own.'}
            </p>
          )}
        </CardContent>
      </Card>
    </>
  );
}
