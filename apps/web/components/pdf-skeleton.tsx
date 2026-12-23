/** The gray outline of a report card, shown where a PDF will appear while it is being made. */
export function PdfSkeleton() {
  return (
    <div
      role="status"
      aria-label="Making the PDF"
      className="mx-auto flex h-full w-full max-w-2xl animate-pulse flex-col gap-5 bg-white p-8"
    >
      <div className="flex items-center gap-4">
        <div className="size-14 shrink-0 rounded-full bg-muted" />
        <div className="grid flex-1 justify-items-center gap-2 pr-14">
          <div className="h-5 w-1/2 rounded bg-muted" />
          <div className="h-3 w-1/3 rounded bg-muted" />
        </div>
      </div>
      <div className="h-6 rounded bg-muted" />
      <div className="grid grid-cols-2 gap-3 rounded border p-3">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-4 rounded bg-muted" />
        ))}
      </div>
      <div className="grid gap-2">
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className="h-5 rounded bg-muted" />
        ))}
      </div>
      <div className="mt-auto grid grid-cols-3 gap-6">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-3 rounded bg-muted" />
        ))}
      </div>
    </div>
  );
}
