/**
 * "Made of other exams" on the New exam and Edit exam forms (backend ADR-0043): internal exams,
 * whose marks are added to this exam's, and the exams of the consolidated report card with their
 * weights. Shown only for the types of organization that use them. Offers the exams of the same
 * year held for every section of this exam and not made of others themselves; the API checks it.
 */
import { api } from '../../../lib/api';
import { can, getMe } from '../../../lib/me';
import { getReports } from '../../../lib/reports';
import type { BranchSections, ExamDetail, ExamListItem, Structure } from '../../../lib/types';
import { ConsolidatedPicker, InternalPicker } from './exam-part-pickers';

/** The part of the structure and everything above it. */
async function partAndAbove(classId: string, branchId: string | undefined): Promise<string[]> {
  const { classes } = await api<Structure>('/academic-structure');
  const parentOf = new Map(classes.map((c) => [c.id, c.parentId]));
  const line = [classId];
  if (!parentOf.has(classId) && branchId) {
    // One section: the structure's list has only the levels above sections.
    const { sections } = await api<BranchSections>(`/branches/${branchId}/sections`);
    const section = sections.find((s) => s.id === classId);
    if (section?.parentId) line.push(section.parentId);
  }
  for (let next = parentOf.get(line.at(-1)!); next; next = parentOf.get(next)) line.push(next);
  return line;
}

export async function ExamParts({
  classId,
  branchId,
  academicYearId,
  exam,
}: {
  classId: string;
  /** Not given = every branch. */
  branchId?: string;
  academicYearId: string;
  /** The exam being edited. */
  exam?: ExamDetail;
}) {
  const reports = await getReports();
  if (!reports.internalExams && !reports.consolidated) return null;
  const me = await getMe();
  const [all, line] = await Promise.all([
    api<ExamListItem[]>(`/exams?academicYearId=${academicYearId}`),
    can(me, 'academic.structure.view') ? partAndAbove(classId, branchId) : null,
  ]);
  const offered = all.filter(
    (e) =>
      e.id !== exam?.id &&
      (!e.branch || e.branch.id === branchId) &&
      (!line || line.includes(e.appliesTo.classId)),
  );
  const choice = (e: ExamListItem) => ({
    id: e.id,
    name: e.name,
    detail: `${e.examType.name} · ${e.startsOn} · ${e.appliesTo.label}`,
  });

  return (
    <div className="grid gap-4">
      <div>
        <h2 className="text-base font-semibold">Made of other exams</h2>
        <p className="text-sm text-muted-foreground">
          Optional. Exams of the same year held for the same sections can be chosen here. They are
          locked before this exam.
        </p>
      </div>
      {reports.internalExams && (
        <InternalPicker
          exams={offered
            .filter((e) => !e.internalExams.length && !e.consolidatedExams.length)
            .map(choice)}
          chosen={exam?.internalExams.map((e) => e.id) ?? []}
        />
      )}
      {reports.consolidated && (
        <ConsolidatedPicker
          exams={offered.filter((e) => !e.consolidatedExams.length).map(choice)}
          chosen={Object.fromEntries(exam?.consolidatedExams.map((e) => [e.id, e.weight]) ?? [])}
        />
      )}
    </div>
  );
}
