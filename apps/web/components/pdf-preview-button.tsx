'use client';
/**
 * A button that shows a PDF in a pop-up before it is downloaded or printed.
 *
 *   <PdfPreviewButton href={`/evaluation/exams/${id}/report-cards`} title="Report cards">
 *     <FileText /> Report cards
 *   </PdfPreviewButton>
 *
 * `period`: also asks "Exams from … to …" (consolidated and progress reports); the dates are
 * added to the address as from= and to=.
 */
import { Button, Input, Label, type ButtonProps } from '@eduplatform/ui';
import { Download, ExternalLink, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { PdfFrame, usePdf } from './pdf-frame';

interface PdfPreviewButtonProps {
  /** The page of this app that gives the PDF. */
  href: string;
  title: string;
  period?: boolean | { from?: string; to?: string };
  variant?: ButtonProps['variant'];
  size?: ButtonProps['size'];
  className?: string;
  children: ReactNode;
}

export function PdfPreviewButton({
  href,
  title,
  period,
  variant = 'outline',
  size,
  className,
  children,
}: PdfPreviewButtonProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        type="button"
        variant={variant}
        size={size}
        className={className}
        onClick={() => setOpen(true)}
      >
        {children}
      </Button>
      {/* Drawn at the end of the page and only while open: a list can have hundreds of these. */}
      {open &&
        createPortal(
          <PdfDialog href={href} title={title} period={period} onClose={() => setOpen(false)} />,
          document.body,
        )}
    </>
  );
}

function PdfDialog({
  href,
  title,
  period,
  onClose,
}: Pick<PdfPreviewButtonProps, 'href' | 'title' | 'period'> & { onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const start = typeof period === 'object' ? period : {};
  const [dates, setDates] = useState({ from: start.from ?? '', to: start.to ?? '' });
  useEffect(() => ref.current?.showModal(), []);

  const [path, search = ''] = href.split('?');
  const query = new URLSearchParams(search);
  if (period) {
    for (const [name, value] of Object.entries(dates)) {
      if (value) query.set(name, value);
      else query.delete(name);
    }
  }
  const url = query.size > 0 ? `${path}?${query}` : path;
  const pdf = usePdf({ key: url, url });

  function show(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    event.stopPropagation(); // not the form of the page behind
    const form = new FormData(event.currentTarget);
    setDates({ from: String(form.get('from') ?? ''), to: String(form.get('to') ?? '') });
  }

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) ref.current?.close(); // the dimmed part
      }}
      className="m-auto h-dvh max-h-none w-full max-w-none bg-card p-0 text-card-foreground shadow-2xl backdrop:bg-black/40 sm:h-[92dvh] sm:max-w-4xl sm:rounded-2xl"
    >
      <div className="flex h-full flex-col gap-3 p-4">
        <div className="flex items-start justify-between gap-3">
          <h2 className="min-w-0 text-lg font-semibold">{title}</h2>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Close"
            onClick={() => ref.current?.close()}
          >
            <X />
          </Button>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          {period && (
            <form onSubmit={show} className="flex flex-wrap items-end gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="pdf-from">Exams from</Label>
                <Input
                  id="pdf-from"
                  name="from"
                  type="date"
                  defaultValue={dates.from}
                  className="w-36 sm:w-40"
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="pdf-to">to</Label>
                <Input
                  id="pdf-to"
                  name="to"
                  type="date"
                  defaultValue={dates.to}
                  className="w-36 sm:w-40"
                />
              </div>
              <Button type="submit" variant="outline">
                Show
              </Button>
            </form>
          )}
          {pdf.url && (
            <div className="flex flex-wrap gap-2 sm:ml-auto">
              <Button asChild variant="outline">
                <a href={pdf.url} target="_blank" rel="noreferrer">
                  <ExternalLink /> Open
                </a>
              </Button>
              <Button asChild>
                <a href={pdf.url} download={`${title}.pdf`}>
                  <Download /> Download
                </a>
              </Button>
            </div>
          )}
        </div>
        <div className="min-h-0 flex-1">
          <PdfFrame pdf={pdf} title={title} />
        </div>
      </div>
    </dialog>
  );
}
