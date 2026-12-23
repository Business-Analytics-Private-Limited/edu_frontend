'use client';
/**
 * The report card settings beside a live preview (backend ADR-0043). While the person types, the
 * API draws a made-up student's card with what is in the form (0.4 seconds after the last key);
 * only "Save" saves. On phones the preview is below the settings.
 *
 * `children` are the forms saved by themselves (logo, signatures): after one of them the page is
 * loaded again, `version` changes and the preview is drawn again.
 */
import {
  ActionForm,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Checkbox,
  Field,
  Input,
  Select,
} from '@eduplatform/ui';
import { ExternalLink } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { PdfFrame, usePdf } from '../../../../components/pdf-frame';
import type { BranchImages, ReportCardSettings } from '../../../../lib/types';
import { saveReportCardSettings } from '../actions';
import { LogoColors } from './logo-colors';

const DEFAULT_COLOR = '#1d4ed8'; // what the color box shows before one is chosen

/** The form as the API's preview wants it. */
function readForm(form: HTMLFormElement) {
  const fields = new FormData(form);
  const text = (name: string) => String(fields.get(name) ?? '').trim();
  return {
    title: text('title') || undefined,
    headerLine: text('headerLine'),
    footerNote: text('footerNote'),
    primaryColor: text('primaryColor'),
    watermark: fields.get('watermark') === 'on',
    signatureLabels: text('signatureLabels')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 4),
  };
}

export function ReportCardWorkspace({
  settings,
  branches,
  canChange,
  version,
  children,
}: {
  settings: ReportCardSettings;
  /** The branches whose signature the user looks after. */
  branches: BranchImages[];
  /** May change the settings of the whole organization. */
  canChange: boolean;
  version: number;
  children: ReactNode;
}) {
  const formBox = useRef<HTMLDivElement>(null);
  const [color, setColor] = useState(settings.primaryColor ?? '');
  const cards = [
    settings.reports.reportCard && { value: 'REPORT_CARD', label: 'Report card' },
    settings.reports.consolidated && { value: 'CONSOLIDATED', label: 'Consolidated report card' },
    settings.reports.progressReport && { value: 'PROGRESS', label: 'Progress report' },
  ].filter((c) => c !== false);
  const [card, setCard] = useState(cards[0]?.value);
  const [branchId, setBranchId] = useState(branches[0]?.branchId ?? '');
  const [typed, setTyped] = useState(0); // goes up with every change in the form
  const [body, setBody] = useState<object | null>(null);

  useEffect(() => {
    const timer = setTimeout(
      () => {
        const form = formBox.current?.querySelector('form');
        if (form) setBody({ ...readForm(form), card, branchId: branchId || undefined });
      },
      typed === 0 ? 0 : 400,
    );
    return () => clearTimeout(timer);
  }, [typed, color, card, branchId]);

  const pdf = usePdf(
    body && {
      key: JSON.stringify([body, version]),
      url: '/evaluation/report-cards/preview',
      body,
    },
  );

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <div className="grid min-w-0 content-start gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Text and color</CardTitle>
          </CardHeader>
          <CardContent>
            <div ref={formBox} onInput={() => setTyped((n) => n + 1)}>
              <ActionForm
                action={saveReportCardSettings}
                submitLabel="Save"
                ownButtons={!canChange}
              >
                <fieldset disabled={!canChange} className="grid min-w-0 gap-4">
                  <Field label="Title *" htmlFor="title">
                    <Input
                      id="title"
                      name="title"
                      required
                      maxLength={80}
                      defaultValue={settings.title}
                    />
                  </Field>
                  <Field
                    label="Line under the name"
                    htmlFor="headerLine"
                    hint="For example the address or affiliation"
                  >
                    <Input
                      id="headerLine"
                      name="headerLine"
                      maxLength={200}
                      defaultValue={settings.headerLine ?? ''}
                    />
                  </Field>
                  <Field label="Note at the bottom" htmlFor="footerNote">
                    <Input
                      id="footerNote"
                      name="footerNote"
                      maxLength={300}
                      defaultValue={settings.footerNote ?? ''}
                    />
                  </Field>
                  <Field
                    label="Signatures"
                    htmlFor="signatureLabels"
                    hint="Up to four, separated by commas. The branch's signature and stamp are printed above the one with “Principal” in it."
                  >
                    <Input
                      id="signatureLabels"
                      name="signatureLabels"
                      defaultValue={settings.signatureLabels.join(', ')}
                      placeholder="Class teacher, Principal, Parent"
                    />
                  </Field>
                  <Field
                    label="Brand color"
                    htmlFor="colorPicker"
                    hint="The title bar, headings and lines"
                  >
                    <div className="flex flex-wrap items-center gap-3">
                      <input
                        id="colorPicker"
                        type="color"
                        value={color || DEFAULT_COLOR}
                        onChange={(e) => setColor(e.target.value)}
                        className="h-9 w-14 cursor-pointer rounded-md border border-input bg-card p-1"
                      />
                      {/* What is saved; empty = no color (gray). */}
                      <input type="hidden" name="primaryColor" value={color} />
                      <span className="font-mono text-sm">{color || 'No color (gray)'}</span>
                      {color && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setColor('')}
                        >
                          No color
                        </Button>
                      )}
                    </div>
                  </Field>
                  {settings.hasLogo && canChange && (
                    <LogoColors
                      src={`/evaluation/report-cards/logo?v=${version}`}
                      value={color}
                      onPick={setColor}
                    />
                  )}
                  <Checkbox
                    name="watermark"
                    defaultChecked={settings.watermark}
                    label="Logo as a watermark"
                    description="Very pale, behind the text. Needs a logo."
                  />
                </fieldset>
              </ActionForm>
            </div>
          </CardContent>
        </Card>
        {children}
      </div>

      <section aria-label="Preview" className="min-w-0">
        <div className="grid gap-3 lg:sticky lg:top-20">
          <div className="flex flex-wrap items-end gap-3">
            <Field label="Preview" htmlFor="previewCard">
              <Select
                id="previewCard"
                value={card}
                onChange={(e) => setCard(e.target.value)}
                className="w-full sm:w-64"
              >
                {cards.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </Select>
            </Field>
            {branches.length > 0 && (
              <Field label="Signature of" htmlFor="previewBranch">
                <Select
                  id="previewBranch"
                  value={branchId}
                  onChange={(e) => setBranchId(e.target.value)}
                  className="w-full sm:w-48"
                >
                  {branches.map((b) => (
                    <option key={b.branchId} value={b.branchId}>
                      {b.name}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
            {pdf.url && (
              <Button asChild variant="outline">
                <a href={pdf.url} target="_blank" rel="noreferrer">
                  <ExternalLink /> Open
                </a>
              </Button>
            )}
          </div>
          <div className="h-[70dvh] lg:h-[calc(100dvh-12rem)]">
            <PdfFrame pdf={pdf} title="Preview of the report card" />
          </div>
          <p className="text-xs text-muted-foreground">
            A made-up student. Changes show here before they are saved.
          </p>
        </div>
      </section>
    </div>
  );
}
