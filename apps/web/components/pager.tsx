/**
 * "1–100 of 6,000" and links to the pages of a long list: first, last and the pages around the
 * open one, so that a list of 240 pages doesn't show 240 links. Shows nothing for one page.
 *
 *   <Pager page={result.page} pageSize={100} total={result.total}
 *          href={(page) => `/students?${new URLSearchParams({ ...filters, page: String(page) })}`} />
 */
import Link from 'next/link';

export function Pager({
  page,
  pageSize,
  total,
  href,
}: {
  page: number;
  pageSize: number;
  total: number;
  /** The address of a page, with the list's filters in it. */
  href: (page: number) => string;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages === 1) return null;
  const first = (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, total);
  const shown = Array.from({ length: pages }, (_, i) => i + 1).filter(
    (n) => n === 1 || n === pages || Math.abs(n - page) <= 1,
  );

  return (
    <nav aria-label="Pages" className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
      {first <= last && (
        <span className="text-muted-foreground tabular-nums">
          {first.toLocaleString('en-IN')}–{last.toLocaleString('en-IN')} of{' '}
          {total.toLocaleString('en-IN')}
        </span>
      )}
      {page > 1 && <PageLink href={href(Math.min(page - 1, pages))}>Previous</PageLink>}
      {shown.map((n, i) => (
        <span key={n} className="flex gap-3">
          {/* A gap in the numbers: 1 … 7 8 9 … 60 */}
          {i > 0 && n - shown[i - 1] > 1 && <span className="text-muted-foreground">…</span>}
          {n === page ? (
            <span aria-current="page" className="font-semibold">
              {n}
            </span>
          ) : (
            <PageLink href={href(n)}>{n}</PageLink>
          )}
        </span>
      ))}
      {page < pages && <PageLink href={href(page + 1)}>Next</PageLink>}
    </nav>
  );
}

function PageLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="text-primary hover:underline">
      {children}
    </Link>
  );
}

/** The page number in the address; 1 when it is missing or not a number. */
export function pageNumber(value: string | undefined) {
  return Math.max(1, Math.floor(Number(value)) || 1);
}
