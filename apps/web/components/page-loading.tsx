'use client';
/**
 * Shows gray outlines in place of the page as soon as a menu item or link is clicked, until the
 * next page is there. Used once, around every page (app/(app)/layout.tsx).
 *
 * Not Next.js's own `loading.tsx`: with it (Next.js 15.5) a form that goes to another page, and
 * now and then a link, stayed on the old page for ever.
 */
import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';

/** Quick pages come without outlines; they would only flicker. */
const WAIT_MS = 150;
/** The next page never came (e.g. no network): show the old one again. */
const GIVE_UP_MS = 15_000;

export function PageLoading({ children }: { children: ReactNode }) {
  const here = `${usePathname()}?${useSearchParams()}`;
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    setLeaving(false); // the new page is there
    let timers: ReturnType<typeof setTimeout>[] = [];
    const stop = () => timers.forEach(clearTimeout);
    function onClick(event: MouseEvent) {
      const link = event.target instanceof Element ? event.target.closest('a') : null;
      // Next.js's <Link> takes the click over (defaultPrevented); a download or a new tab doesn't.
      if (!link || !event.defaultPrevented || link.origin !== window.location.origin) return;
      const { pathname, search } = window.location;
      if (link.pathname === pathname && link.search === search) return; // already here
      stop();
      timers = [
        setTimeout(() => setLeaving(true), WAIT_MS),
        setTimeout(() => setLeaving(false), GIVE_UP_MS),
      ];
    }
    // On the window, so it runs after <Link>'s own handler.
    window.addEventListener('click', onClick);
    return () => {
      stop();
      window.removeEventListener('click', onClick);
    };
  }, [here]);

  return (
    <>
      {leaving && <PageSkeleton />}
      <div hidden={leaving}>{children}</div>
    </>
  );
}

/** Gray outlines of a list page: title, figures, table. */
function PageSkeleton() {
  return (
    <div role="status" aria-label="Loading" className="animate-pulse">
      <div className="mb-6 grid gap-2">
        <div className="h-7 w-56 rounded bg-muted-foreground/15" />
        <div className="h-4 w-full max-w-md rounded bg-muted-foreground/10" />
      </div>
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-24 rounded-2xl border bg-card" />
        ))}
      </div>
      <div className="grid gap-3 rounded-2xl border bg-card p-4">
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <div key={i} className="h-6 rounded bg-muted-foreground/10" />
        ))}
      </div>
    </div>
  );
}
