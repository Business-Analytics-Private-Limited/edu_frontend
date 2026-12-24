'use client';
/**
 * Biometric punch logs table with branch/device clarity and progressive infinite-scroll loading.
 */
import { Badge, Button, Table, TableHead, Td, Th } from '@eduplatform/ui';
import { ArrowUp } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { Punch } from '../../../../lib/types';
import { clock, niceDay } from '../labels';

const PAGE_SIZE = 25;

const STATE_LABEL: Record<Punch['state'], string> = {
  PROCESSED: 'Counted',
  UNMAPPED: 'Waiting for mapping',
  IGNORED: 'Ignored',
};

export interface PunchesTableProps {
  punches: Punch[];
  timeZone: string;
  branchName?: string;
}

export function PunchesTable({ punches, timeZone, branchName }: PunchesTableProps) {
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [showScrollTop, setShowScrollTop] = useState(false);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [punches]);

  useEffect(() => {
    const onScroll = () => setShowScrollTop(window.scrollY > 300);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const loadMore = useCallback(() => {
    setVisibleCount((prev) => Math.min(prev + PAGE_SIZE, punches.length));
  }, [punches.length]);

  const visiblePunches = punches.slice(0, visibleCount);
  const hasMore = visibleCount < punches.length;

  return (
    <>
      <Table className="min-w-0">
        <TableHead>
          <tr>
            <Th>Time</Th>
            {branchName && <Th>Branch</Th>}
            <Th>Device</Th>
            <Th>User</Th>
            <Th>Result</Th>
          </tr>
        </TableHead>
        <tbody>
          {visiblePunches.map((p) => (
            <tr key={p.id}>
              <Td>
                {niceDay(p.punchedAt)} {clock(p.punchedAt, timeZone)}
              </Td>
              {branchName && <Td className="text-muted-foreground">{branchName}</Td>}
              <Td className="font-medium">{p.deviceName ?? 'Unknown device'}</Td>
              <Td className="font-mono">{p.deviceUserId}</Td>
              <Td>
                <Badge
                  variant={
                    p.state === 'PROCESSED'
                      ? 'success'
                      : p.state === 'UNMAPPED'
                        ? 'warning'
                        : 'outline'
                  }
                >
                  {STATE_LABEL[p.state]}
                </Badge>
                {p.note && <div className="text-xs text-muted-foreground">{p.note}</div>}
              </Td>
            </tr>
          ))}
          {punches.length === 0 && (
            <tr>
              <Td colSpan={branchName ? 5 : 4} className="py-6 text-center text-muted-foreground">
                No punches for this selection.
              </Td>
            </tr>
          )}
        </tbody>
      </Table>
      {punches.length > PAGE_SIZE && (
        <div className="mt-4 flex justify-center">
          {hasMore ? (
            <Button type="button" size="sm" variant="outline" onClick={loadMore}>
              Load more
            </Button>
          ) : (
            <p className="text-xs text-muted-foreground">
              All {punches.length} punches loaded
            </p>
          )}
        </div>
      )}
      {showScrollTop && (
        <Button
          type="button"
          size="icon"
          variant="default"
          aria-label="Scroll to top"
          title="Scroll to top"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className="fixed bottom-6 right-6 z-30 rounded-full shadow-lg"
        >
          <ArrowUp className="size-4" />
        </Button>
      )}
    </>
  );
}
