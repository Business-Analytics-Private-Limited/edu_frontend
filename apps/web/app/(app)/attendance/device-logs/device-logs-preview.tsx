'use client';
/**
 * Interactive Device Logs preview:
 * - Shows a card per device in the selected branch.
 * - Clicking a device card opens a centered preview modal with Today & Past days tabs,
 *   a date selector for archived past days, and a top-right Refresh button.
 */
import {
  Badge,
  Button,
  Input,
  Table,
  TableHead,
  Td,
  Th,
} from '@eduplatform/ui';
import { ArrowUp, Loader2, RefreshCw, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { AttendanceDevice, Punch } from '../../../../lib/types';
import { fetchBranchDevices, fetchBranchPunches } from '../actions';
import { clock, niceDay } from '../labels';

const PAGE_SIZE = 25;

const STATE_LABEL: Record<Punch['state'], string> = {
  PROCESSED: 'Counted',
  UNMAPPED: 'Waiting for mapping',
  IGNORED: 'Ignored',
};

export interface DeviceLogsPreviewProps {
  devices: AttendanceDevice[];
  initialPunches: Punch[];
  minDate?: string;
  branchId: string;
  branchName: string;
  timeZone: string;
}

export function DeviceLogsPreview({
  devices,
  initialPunches,
  minDate,
  branchId,
  branchName,
  timeZone,
}: DeviceLogsPreviewProps) {
  const todayStr = useMemo(
    () => new Intl.DateTimeFormat('en-CA', { timeZone }).format(new Date()),
    [timeZone],
  );

  const [deviceList, setDeviceList] = useState<AttendanceDevice[]>(devices);
  const [todayPunches, setTodayPunches] = useState<Punch[]>(initialPunches);
  const [pastPunches, setPastPunches] = useState<Punch[]>([]);
  const [activeDeviceId, setActiveDeviceId] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [loadingPast, setLoadingPast] = useState(false);
  const [refreshingDevices, setRefreshingDevices] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [mounted, setMounted] = useState(false);

  const dialogRef = useRef<HTMLDialogElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    setDeviceList(devices);
  }, [devices]);

  useEffect(() => {
    setTodayPunches(initialPunches);
  }, [initialPunches]);

  const activeDevice = useMemo(
    () => deviceList.find((d) => d.id === activeDeviceId) ?? null,
    [deviceList, activeDeviceId],
  );

  const refreshDevicesOnly = async () => {
    setRefreshingDevices(true);
    try {
      const fresh = await fetchBranchDevices(branchId);
      if (fresh) setDeviceList(fresh);
    } finally {
      setRefreshingDevices(false);
    }
  };

  const loadPastDay = async (day: string) => {
    if (!day) {
      setPastPunches([]);
      return;
    }
    setLoadingPast(true);
    try {
      const rows = await fetchBranchPunches(branchId, day);
      setPastPunches(rows ?? []);
    } finally {
      setLoadingPast(false);
    }
  };

  const openDevice = (deviceId: string) => {
    setActiveDeviceId(deviceId);
    setSelectedDate(todayStr);
    setVisibleCount(PAGE_SIZE);
    setShowScrollTop(false);
    requestAnimationFrame(() => {
      dialogRef.current?.showModal();
    });
  };

  const closeDrawer = () => {
    dialogRef.current?.close();
    setActiveDeviceId(null);
  };

  const selectDate = (date: string) => {
    if (!date || date > todayStr || (minDate && date < minDate)) return;
    setSelectedDate(date);
    setVisibleCount(PAGE_SIZE);
    if (date !== todayStr) {
      void loadPastDay(date);
    }
  };

  const refreshLogsOnly = async () => {
    setRefreshing(true);
    try {
      if (selectedDate === todayStr) {
        const fresh = await fetchBranchPunches(branchId);
        if (fresh) setTodayPunches(fresh);
      } else {
        const fresh = await fetchBranchPunches(branchId, selectedDate);
        if (fresh) setPastPunches(fresh);
      }
    } finally {
      setRefreshing(false);
    }
  };

  const isToday = selectedDate === todayStr;
  const activeSource = isToday ? todayPunches : pastPunches;

  const filteredPunches = useMemo(() => {
    if (!activeDevice) return [];
    return activeSource.filter((p) => p.deviceId === activeDevice.id);
  }, [activeSource, activeDevice]);

  const visiblePunches = filteredPunches.slice(0, visibleCount);
  const hasMore = visibleCount < filteredPunches.length;

  const loadMore = useCallback(() => {
    setVisibleCount((prev) => Math.min(prev + PAGE_SIZE, filteredPunches.length));
  }, [filteredPunches.length]);

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-medium">Devices in {branchName}</h2>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={refreshingDevices}
          onClick={refreshDevicesOnly}
        >
          {refreshingDevices ? (
            <Loader2 className="size-3.5 animate-spin" />
          ) : (
            <RefreshCw className="size-3.5" />
          )}
          {refreshingDevices ? 'Refreshing…' : 'Refresh'}
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {deviceList.map((d) => {
          const devPunches = todayPunches.filter((p) => p.deviceId === d.id);
          const counted = devPunches.filter((p) => p.state === 'PROCESSED').length;
          const unmapped = devPunches.filter((p) => p.state === 'UNMAPPED').length;
          return (
            <button
              key={d.id}
              type="button"
              onClick={() => openDevice(d.id)}
              className="w-full cursor-pointer rounded-xl border bg-card p-5 text-left transition-colors hover:border-primary/60 hover:bg-accent/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-base font-semibold">{d.name}</span>
                <Badge variant={d.online ? 'success' : 'outline'}>
                  {d.online ? 'Online' : 'Offline'}
                </Badge>
              </div>
              <div className="mt-1 text-xs text-muted-foreground">
                {branchName} · {d.syncMode} · {d.serialNo}
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs">
                <div className="flex flex-wrap gap-2">
                  <span className="font-medium text-foreground">{devPunches.length} today</span>
                  <span className="text-muted-foreground">· {counted} counted</span>
                  <span className="text-muted-foreground">· {unmapped} unmapped</span>
                </div>
                <span className="font-medium text-primary">View logs →</span>
              </div>
            </button>
          );
        })}
        {deviceList.length === 0 && (
          <p className="col-span-full rounded-lg border p-8 text-center text-sm text-muted-foreground">
            No devices registered in {branchName}.
          </p>
        )}
      </div>

      {mounted &&
        createPortal(
          <dialog
            ref={dialogRef}
            aria-label={activeDevice ? `${activeDevice.name} logs` : 'Device logs'}
            onClose={() => setActiveDeviceId(null)}
            onClick={(e) => {
              if (e.target === e.currentTarget) closeDrawer();
            }}
            className="m-auto h-[85dvh] max-h-[85dvh] w-[min(94vw,56rem)] max-w-full rounded-2xl border border-border bg-card p-0 text-card-foreground shadow-2xl backdrop:bg-black/45 backdrop:backdrop-blur-[2px]"
          >
            {activeDevice && (
              <div className="flex h-full flex-col">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b px-5 py-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h2 className="text-lg font-semibold">{activeDevice.name} · Logs</h2>
                      <Badge variant={activeDevice.online ? 'success' : 'outline'}>
                        {activeDevice.online ? 'Online' : 'Offline'}
                      </Badge>
                    </div>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      {branchName} · {activeDevice.syncMode} · {activeDevice.serialNo}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={refreshing}
                      onClick={refreshLogsOnly}
                    >
                      {refreshing ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <RefreshCw className="size-3.5" />
                      )}
                      {refreshing ? 'Refreshing…' : 'Refresh'}
                    </Button>
                    <button
                      type="button"
                      aria-label="Close"
                      onClick={closeDrawer}
                      className="rounded-md p-2 text-muted-foreground hover:bg-accent hover:text-foreground"
                    >
                      <X className="size-4" />
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 border-b bg-muted/30 px-5 py-3">
                  <button
                    type="button"
                    onClick={() => selectDate(todayStr)}
                    className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                      selectedDate === todayStr
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'bg-card hover:bg-accent'
                    }`}
                  >
                    Today
                  </button>

                  <Input
                    type="date"
                    aria-label="Select past date"
                    value={selectedDate}
                    min={minDate}
                    max={todayStr}
                    onChange={(e) => selectDate(e.target.value)}
                    className="h-8 w-40 text-xs"
                  />

                  <span className="ml-auto text-xs text-muted-foreground">
                    {isToday
                      ? `Today's logs · ${filteredPunches.length} log(s)`
                      : `${niceDay(selectedDate)} · ${filteredPunches.length} log(s)`}
                  </span>
                </div>

                <div
                  ref={bodyRef}
                  onScroll={(e) => setShowScrollTop(e.currentTarget.scrollTop > 250)}
                  className="relative flex-1 overflow-y-auto px-5 py-4"
                >
                  {!isToday && loadingPast ? (
                    <div className="flex items-center justify-center gap-3 py-12 text-sm text-muted-foreground">
                      <Loader2 className="size-4 animate-spin text-primary" />
                      <span>Loading logs for {niceDay(selectedDate)}…</span>
                    </div>
                  ) : (
                    <>
                      <Table className="min-w-0">
                        <TableHead>
                          <tr>
                            <Th>Time</Th>
                            <Th>Branch</Th>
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
                              <Td className="text-muted-foreground">{branchName}</Td>
                              <Td className="font-medium">{p.deviceName ?? activeDevice.name}</Td>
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
                                {p.note && (
                                  <div className="text-xs text-muted-foreground">{p.note}</div>
                                )}
                              </Td>
                            </tr>
                          ))}
                          {filteredPunches.length === 0 && (
                            <tr>
                              <Td colSpan={5} className="py-8 text-center text-muted-foreground">
                                {isToday
                                  ? 'No punches received today yet.'
                                  : `No punches archived for ${niceDay(selectedDate)}.`}
                              </Td>
                            </tr>
                          )}
                        </tbody>
                      </Table>

                      {filteredPunches.length > PAGE_SIZE && (
                        <div className="mt-4 flex justify-center">
                          {hasMore ? (
                            <Button type="button" size="sm" variant="outline" onClick={loadMore}>
                              Load more
                            </Button>
                          ) : (
                            <p className="text-xs text-muted-foreground">
                              All {filteredPunches.length} punches loaded
                            </p>
                          )}
                        </div>
                      )}
                    </>
                  )}

                  {showScrollTop && (
                    <Button
                      type="button"
                      size="icon"
                      variant="default"
                      aria-label="Scroll to top"
                      title="Scroll to top"
                      onClick={() => bodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}
                      className="sticky bottom-4 float-right rounded-full shadow-lg"
                    >
                      <ArrowUp className="size-4" />
                    </Button>
                  )}
                </div>
              </div>
            )}
          </dialog>,
          document.body,
        )}
    </>
  );
}
