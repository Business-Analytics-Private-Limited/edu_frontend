'use client';
/**
 * The two lists of exam-parts.tsx: tick the internal exams; tick the exams of the consolidated
 * report card and give each its weight (this exam's own share is shown while typing).
 * Read by readParts() in actions.ts.
 */
import { Checkbox, Input } from '@eduplatform/ui';
import { useState } from 'react';

export interface ExamChoice {
  id: string;
  name: string;
  /** Type, date and class, to tell exams apart. */
  detail: string;
}

const NONE = 'No exam to choose yet: create it first, then come back to this exam with Edit.';

export function InternalPicker({ exams, chosen }: { exams: ExamChoice[]; chosen: string[] }) {
  return (
    <fieldset className="min-w-0 rounded-xl border p-4">
      <legend className="px-1 text-sm font-medium">Internal exams</legend>
      <input type="hidden" name="showsInternal" value="1" />
      <p className="mb-3 text-sm text-muted-foreground">
        Their marks are added to this exam&apos;s marks, subject by subject: 20 internal + 80 here =
        100. A student must reach the pass marks of each.
      </p>
      {exams.length === 0 && <p className="text-sm text-muted-foreground">{NONE}</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        {exams.map((e) => (
          <Checkbox
            key={e.id}
            name="internalExam"
            value={e.id}
            defaultChecked={chosen.includes(e.id)}
            label={e.name}
            description={e.detail}
          />
        ))}
      </div>
    </fieldset>
  );
}

export function ConsolidatedPicker({
  exams,
  chosen,
}: {
  exams: ExamChoice[];
  /** Exam id -> weight. */
  chosen: Record<string, number>;
}) {
  // Exam id -> what is typed; a ticked exam is in the list, an unticked one isn't.
  const [weights, setWeights] = useState<Record<string, string>>(
    Object.fromEntries(Object.entries(chosen).map(([id, weight]) => [id, String(weight)])),
  );
  const ticked = Object.keys(weights).length;
  const own = 100 - Object.values(weights).reduce((sum, w) => sum + (Number(w) || 0), 0);

  function tick(id: string, on: boolean) {
    setWeights(({ [id]: _, ...others }) => (on ? { ...others, [id]: '' } : others));
  }

  return (
    <fieldset className="min-w-0 rounded-xl border p-4">
      <legend className="px-1 text-sm font-medium">Consolidated report card</legend>
      <input type="hidden" name="showsConsolidated" value="1" />
      <p className="mb-3 text-sm text-muted-foreground">
        One card over several exams, each subject out of 100. Tick the exams and give their weight;
        this exam takes the rest.
      </p>
      {exams.length === 0 && <p className="text-sm text-muted-foreground">{NONE}</p>}
      <div className="grid gap-3">
        {exams.map((e) => (
          <div key={e.id} className="flex flex-wrap items-center justify-between gap-2">
            <Checkbox
              name="consolidatedExam"
              value={e.id}
              checked={e.id in weights}
              onChange={(event) => tick(e.id, event.target.checked)}
              label={e.name}
              description={e.detail}
            />
            {e.id in weights && (
              <span className="flex items-center gap-2 text-sm">
                <Input
                  name={`weight_${e.id}`}
                  type="number"
                  min={0.01}
                  max={99.99}
                  step={0.01}
                  required
                  value={weights[e.id]}
                  onChange={(event) =>
                    setWeights((before) => ({ ...before, [e.id]: event.target.value }))
                  }
                  aria-label={`Weight of ${e.name} in %`}
                  className="w-24 text-right"
                />
                %
              </span>
            )}
          </div>
        ))}
      </div>
      {ticked > 0 && (
        <p
          aria-live="polite"
          className={`mt-3 border-t pt-3 text-sm font-medium ${own > 0 ? '' : 'text-destructive'}`}
        >
          {own > 0
            ? `This exam: ${Math.round(own * 100) / 100} %`
            : 'The weights must leave something for this exam (less than 100 % together)'}
        </p>
      )}
    </fieldset>
  );
}
