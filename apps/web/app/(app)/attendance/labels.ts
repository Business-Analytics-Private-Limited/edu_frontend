/**
 * Words, short letters and small helpers shown on the attendance screens.
 */
import type {
  AlertChannel,
  AttendanceSlotType,
  AttendanceSource,
  AttendanceStatus,
  LeaveStatus,
  MarkingMode,
  MergeRule,
} from '../../../lib/types';
import { niceDay } from '../../../lib/dates';

export const STATUSES: { value: AttendanceStatus; label: string; short: string }[] = [
  { value: 'PRESENT', label: 'Present', short: 'P' },
  { value: 'ABSENT', label: 'Absent', short: 'A' },
  { value: 'LATE', label: 'Late', short: 'L' },
  { value: 'HALF_DAY', label: 'Half day', short: 'H' },
  { value: 'ON_LEAVE', label: 'On leave', short: 'Lv' },
  { value: 'HOLIDAY', label: 'Holiday', short: 'Hd' },
];

export const SLOT_TYPES: { value: AttendanceSlotType; label: string }[] = [
  { value: 'CLASS', label: 'Class' },
  { value: 'LIBRARY', label: 'Library' },
  { value: 'LAB', label: 'Lab' },
  { value: 'BREAK', label: 'Break' },
  { value: 'LUNCH', label: 'Lunch' },
  { value: 'OTHER', label: 'Other' },
];

export const STATUS_LABEL = Object.fromEntries(STATUSES.map((s) => [s.value, s.label])) as Record<
  AttendanceStatus,
  string
>;

/** The colour of a status badge. */
export const STATUS_VARIANT: Record<
  AttendanceStatus,
  'success' | 'destructive' | 'warning' | 'outline'
> = {
  PRESENT: 'success',
  ABSENT: 'destructive',
  LATE: 'warning',
  HALF_DAY: 'warning',
  ON_LEAVE: 'outline',
  HOLIDAY: 'outline',
};

export const SOURCE_LABEL: Record<AttendanceSource, string> = {
  MANUAL: 'Marked by staff',
  IMPORT: 'Imported',
  BIOMETRIC: 'Device',
  LEAVE: 'Approved leave',
};

export const LEAVE_LABEL: Record<LeaveStatus, string> = {
  PENDING: 'Waiting',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  CANCELLED: 'Cancelled',
};

export const LEAVE_VARIANT: Record<LeaveStatus, 'warning' | 'success' | 'destructive' | 'outline'> =
  {
    PENDING: 'warning',
    APPROVED: 'success',
    REJECTED: 'destructive',
    CANCELLED: 'outline',
  };

export const MODE_LABEL: Record<MarkingMode, string> = {
  DAILY: 'Once a day',
  PERIOD: 'Every period',
};

export const MERGE_LABEL: Record<MergeRule, string> = {
  MANUAL_WINS: "A teacher's mark stays (device marks only unmarked students)",
  BIOMETRIC_WINS: 'The device replaces a teacher’s mark',
};

export const CHANNEL_LABEL: Record<AlertChannel, string> = {
  APP: 'In the app (portal)',
  SMS: 'SMS',
  EMAIL: 'Email',
};

export const WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

/** "3 Dec 2026" or "3 Dec 2026 to 5 Dec 2026" */
export function dayRange(from: string, to: string): string {
  return from.slice(0, 10) === to.slice(0, 10)
    ? niceDay(from)
    : `${niceDay(from)} to ${niceDay(to)}`;
}
