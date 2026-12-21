/**
 * The subject rows of the New exam and Edit exam forms (backend ADR-0035, ADR-0037): tick box,
 * maximum, pass marks, date, portion and syllabus chapters. The form fields are subject,
 * max_<id>, pass_<id>, date_<id>, portion_<id> and chapter_<id>, read by `readSubjects` in
 * actions.ts. Edit exam passes each row's current values so the form opens as the exam is.
 */
import { Checkbox, Input, Table, TableHead, Td, Th } from '@eduplatform/ui';

/** The subject rows of the form: tick box, maximum, pass marks, date, portion and chapters. */
export function SubjectTable({
  rows,
}: {
  rows: {
    id: string;
    code: string;
    name: string;
    ticked: boolean;
    where?: string;
    chapters: { id: string; name: string }[];
    /** Current values (Edit exam); New exam uses 100 / 35 and blanks. */
    maxMarks?: number;
    passMarks?: number;
    examDate?: string | null;
    portion?: string | null;
    chapterIds?: string[];
  }[];
}) {
  return (
    <Table>
      <TableHead>
        <tr>
          <Th>Subject</Th>
          <Th>Maximum</Th>
          <Th>Pass</Th>
          <Th>Date (optional)</Th>
          <Th>Portion (optional)</Th>
          <Th>Chapters (optional)</Th>
        </tr>
      </TableHead>
      <tbody>
        {rows.map((s) => (
          <tr key={s.id}>
            <Td>
              <Checkbox
                name="subject"
                value={s.id}
                defaultChecked={s.ticked}
                label={`${s.name} (${s.code})`}
                description={s.where}
              />
            </Td>
            <Td>
              <Input
                name={`max_${s.id}`}
                type="number"
                min={1}
                max={1000}
                step="0.01"
                defaultValue={s.maxMarks ?? 100}
                aria-label={`${s.name}: maximum marks`}
                className="w-24"
              />
            </Td>
            <Td>
              <Input
                name={`pass_${s.id}`}
                type="number"
                min={0}
                max={1000}
                step="0.01"
                defaultValue={s.passMarks ?? 35}
                aria-label={`${s.name}: pass marks`}
                className="w-24"
              />
            </Td>
            <Td>
              <Input
                name={`date_${s.id}`}
                type="date"
                defaultValue={s.examDate ?? ''}
                aria-label={`${s.name}: date`}
                className="w-40"
              />
            </Td>
            <Td>
              <Input
                name={`portion_${s.id}`}
                maxLength={300}
                defaultValue={s.portion ?? ''}
                placeholder="Ch 1-4"
                aria-label={`${s.name}: portion`}
                className="w-48"
              />
            </Td>
            <Td>
              {s.chapters.length === 0 ? (
                <span className="text-xs text-muted-foreground">No syllabus yet</span>
              ) : (
                <details>
                  <summary className="cursor-pointer text-sm">
                    {s.chapters.length} chapter(s)
                  </summary>
                  <div className="mt-2 grid gap-1">
                    {s.chapters.map((c) => (
                      <Checkbox
                        key={c.id}
                        name={`chapter_${s.id}`}
                        value={c.id}
                        label={c.name}
                        defaultChecked={s.chapterIds?.includes(c.id)}
                      />
                    ))}
                  </div>
                </details>
              )}
            </Td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}
