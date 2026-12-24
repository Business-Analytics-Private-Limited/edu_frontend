'use client';
/**
 * What a page shows instead of its content when it can't be shown (docs/05-module-catalog.md
 * §5.6: never a broken screen). Next.js picks them up from the files error.tsx and not-found.tsx:
 *
 *   'use client';
 *   export { PageError as default } from '@eduplatform/ui';     // error.tsx
 *   export { PageNotFound as default } from '@eduplatform/ui';  // not-found.tsx
 */
import { SearchX, TriangleAlert } from 'lucide-react';
import { Button } from './button';
import { EmptyState } from './empty-state';

/**
 * Something failed: the API is down or answered an error. Next.js hides the server's own message
 * from the browser, so the text names the usual reasons.
 */
export function PageError() {
  return (
    <EmptyState
      icon={<TriangleAlert />}
      title="This page can't be shown right now"
      description="The server may be busy or restarting, or too many pages were opened in a short time. Nothing you saved is lost. Wait a minute and try again."
      action={
        <div className="flex flex-wrap justify-center gap-2">
          <Button onClick={() => window.location.reload()}>Try again</Button>
          <Button asChild variant="outline">
            {/* A full page load on purpose: it also recovers when the app itself is stuck. */}
            <a href="/">Back to the start page</a>
          </Button>
        </div>
      }
    />
  );
}

/** The address is wrong, or the record was deleted or belongs to someone else. */
export function PageNotFound() {
  return (
    <EmptyState
      icon={<SearchX />}
      title="Not found"
      description="There is no such page or record. It may have been deleted, or the link is wrong."
      action={
        <Button asChild variant="outline">
          <a href="/">Back to the start page</a>
        </Button>
      }
    />
  );
}
