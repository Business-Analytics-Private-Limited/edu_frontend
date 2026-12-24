/** The Add / Edit form of a public exam: name, code, stage and papers, one per line. */
import { ActionForm, Field, Input, Select, Textarea } from '@eduplatform/ui';
import type { PublicExamType } from '../../../../../lib/types';
import { savePublicExamType } from '../actions';
import { STAGES } from '../labels';

export function PublicExamTypeForm({ type }: { type?: PublicExamType }) {
  return (
    <ActionForm
      action={savePublicExamType.bind(null, type?.id ?? null)}
      submitLabel={type ? 'Save' : 'Add exam'}
      resetOnSuccess={!type}
    >
      <Field label="Name *" htmlFor="name">
        <Input
          id="name"
          name="name"
          required
          maxLength={100}
          defaultValue={type?.name}
          placeholder="Jr Inter IPE"
        />
      </Field>
      {!type && (
        <Field label="Code *" htmlFor="code" hint="Short and unique, e.g. JR-IPE">
          <Input
            id="code"
            name="code"
            required
            maxLength={20}
            pattern="[A-Za-z0-9_\-]+"
            title="Letters, digits, _ and - only"
          />
        </Field>
      )}
      <Field
        label="Kind *"
        htmlFor="stage"
        hint="1st and 2nd year board exams make up the overall percentage. Entrance exams may have marks below zero."
      >
        <Select id="stage" name="stage" required defaultValue={type?.stage ?? 'ENTRANCE'}>
          {Object.entries(STAGES).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Papers *" htmlFor="papers" hint='One per line: "code, name, maximum marks"'>
        <Textarea
          id="papers"
          name="papers"
          required
          rows={type ? Math.max(6, type.papers.length + 1) : 5}
          className="font-mono text-sm"
          defaultValue={type?.papers.map((p) => `${p.code}, ${p.name}, ${p.maxMarks}`).join('\n')}
          placeholder={'M1A, Maths 1A, 75\nPHY, Physics, 60'}
        />
      </Field>
    </ActionForm>
  );
}
