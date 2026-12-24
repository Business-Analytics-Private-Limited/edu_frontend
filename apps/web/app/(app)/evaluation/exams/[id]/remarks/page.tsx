/**
 * /evaluation/exams/:id/remarks?sectionId=: the class teacher's remark on each student of a
 * section (backend ADR-0043), printed on the report card. Editable while the exam is open.
 */
import { ActionForm, PageHeader, Textarea } from '@eduplatform/ui';
import { api } from '../../../../../../lib/api';
import type { ExamRemarks } from '../../../../../../lib/types';
import { saveRemarks } from '../../../actions';

export default async function RemarksPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ sectionId?: string }>;
}) {
  const { id } = await params;
  const { sectionId = '' } = await searchParams;
  const { exam, section, students, canEnter } = await api<ExamRemarks>(
    `/exams/${id}/remarks?sectionId=${sectionId}`,
  );

  const list = (
    <div className="grid max-w-4xl divide-y rounded-2xl border bg-card shadow-sm">
      {students.length === 0 && (
        <p className="p-8 text-center text-sm text-muted-foreground">
          No students were placed in this section during the exam.
        </p>
      )}
      {students.map((s) => (
        <div
          key={s.studentId}
          className="grid gap-2 p-4 sm:grid-cols-[14rem_minmax(0,1fr)] sm:items-center"
        >
          <div>
            <p className="font-medium">
              {s.rollNo && <span className="mr-2 text-muted-foreground">{s.rollNo}</span>}
              {s.fullName}
            </p>
            <p className="text-xs text-muted-foreground">
              <span className="font-mono">{s.admissionNo}</span>
              {s.percentage !== null && ` · ${s.percentage}%`}
              {s.grade && ` · ${s.grade}`}
            </p>
          </div>
          {canEnter ? (
            <>
              <input type="hidden" name={`o_${s.studentId}`} value={s.remark ?? ''} />
              <Textarea
                name={`r_${s.studentId}`}
                rows={2}
                maxLength={300}
                defaultValue={s.remark ?? ''}
                placeholder="Good progress in Mathematics…"
                aria-label={`Remark on ${s.fullName}`}
              />
            </>
          ) : (
            <p className="text-sm">{s.remark ?? '—'}</p>
          )}
        </div>
      ))}
    </div>
  );

  return (
    <>
      <PageHeader
        back={{ href: `/evaluation/exams/${id}`, label: 'Back to the exam' }}
        title={`${exam.name}: remarks`}
        description={`${section.label}. ${
          canEnter
            ? 'Printed on the report card. Empty a box to remove a remark.'
            : exam.status === 'LOCKED'
              ? 'The exam is locked: remarks can only be read.'
              : 'You may read these remarks.'
        }`}
      />
      {canEnter && students.length > 0 ? (
        <ActionForm action={saveRemarks.bind(null, id, sectionId)} submitLabel="Save remarks">
          {list}
        </ActionForm>
      ) : (
        list
      )}
    </>
  );
}
