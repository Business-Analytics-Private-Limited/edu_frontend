'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { getDeviceLogsVersion } from '../actions';

/**
 * Checks the lightweight in-memory device logs version on an interval and only refreshes
 * the page when new punches or poll status changes actually occurred.
 */
export function DevicesAutoRefresh({
  enabled,
  branchId,
  initialVersion,
  intervalMs = 60_000,
}: {
  enabled: boolean;
  branchId: string;
  initialVersion: number;
  intervalMs?: number;
}) {
  const router = useRouter();
  const versionRef = useRef(initialVersion);

  useEffect(() => {
    versionRef.current = initialVersion;
  }, [initialVersion]);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    const id = setInterval(async () => {
      const next = await getDeviceLogsVersion(branchId);
      if (!active || !next) return;
      if (next.version !== versionRef.current) {
        versionRef.current = next.version;
        router.refresh();
      }
    }, intervalMs);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, [enabled, branchId, intervalMs, router]);

  return null;
}
