'use client';
/**
 * Shows a PDF inside the page: the skeleton while it is made, the API's message if it fails.
 * The PDF is loaded first and shown from the browser's memory (a blob: address), because our own
 * pages may not be put in a frame (X-Frame-Options, next.config.ts). Many phones can't show a PDF
 * inside a page, so there is always an "Open" link.
 *
 *   const pdf = usePdf(request);          // null = nothing to load yet
 *   <PdfFrame pdf={pdf} title="…" />
 */
import { useEffect, useState } from 'react';
import { PdfSkeleton } from './pdf-skeleton';

export interface PdfState {
  /** blob: address of the newest PDF; stays while the next one is being made. */
  url?: string;
  error?: string;
  loading: boolean;
}

/** Loads a PDF: an address, or an address with a body to POST. Loads again when `key` changes. */
export function usePdf(request: { key: string; url: string; body?: unknown } | null): PdfState {
  const [state, setState] = useState<PdfState>({ loading: true });
  useEffect(() => {
    if (!request) return;
    const stop = new AbortController();
    setState((s) => ({ ...s, loading: true }));
    fetch(request.url, {
      signal: stop.signal,
      ...(request.body === undefined
        ? {}
        : {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(request.body),
          }),
    })
      .then(async (res) => {
        if (!res.ok || !res.headers.get('content-type')?.includes('pdf')) {
          throw new Error(res.ok ? 'Please log in again' : await res.text());
        }
        const url = URL.createObjectURL(await res.blob());
        if (stop.signal.aborted) return URL.revokeObjectURL(url);
        setState({ url, loading: false });
      })
      .catch((error: Error) => {
        if (!stop.signal.aborted) {
          setState({ error: error.message || 'The PDF could not be made', loading: false });
        }
      });
    return () => stop.abort();
    // The key says what is asked; the request object itself is new on every drawing.
  }, [request?.key]);
  // Free the memory of a PDF that is no longer shown.
  useEffect(
    () => () => {
      if (state.url) URL.revokeObjectURL(state.url);
    },
    [state.url],
  );
  return state;
}

export function PdfFrame({ pdf, title }: { pdf: PdfState; title: string }) {
  return (
    <div className="relative h-full min-h-0 overflow-hidden rounded-lg border bg-muted">
      {pdf.url && (
        <iframe src={`${pdf.url}#navpanes=0&view=FitH`} title={title} className="size-full" />
      )}
      {!pdf.url && pdf.loading && <PdfSkeleton />}
      {pdf.url && pdf.loading && (
        <span className="absolute left-3 top-3 animate-pulse rounded-full bg-foreground/80 px-3 py-1 text-xs text-background">
          Updating…
        </span>
      )}
      {pdf.error && (
        <p role="alert" className="p-8 text-center text-sm text-destructive">
          {pdf.error}
        </p>
      )}
    </div>
  );
}
