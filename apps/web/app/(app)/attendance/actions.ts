'use server';
/**
 * Server actions for the Attendance screens (backend ADR-0021, ADR-0039). Each one calls the API
 * and returns { success } or { error } for <ActionForm>.
 */
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { api, errorMessage } from '../../../lib/api';
import { parseCsv } from '../../../lib/csv';
import { flash } from '../../../lib/flash';
import type {
  AttendanceDevice,
  AttendanceImportProblem,
  AttendanceImportResult,
  AttendanceStatus,
  FormState,
  Page,
  Punch,
  StudentListItem,
} from '../../../lib/types';

/** A current student's id by admission number (forms ask for the number, the API wants the id). */
async function studentByAdmissionNo(no: string): Promise<{ id: string } | { error: string }> {
  if (!no) return { error: 'Type the admission number' };
  try {
    const found = await api<Page<StudentListItem>>(
      `/students?${new URLSearchParams({ search: no, pageSize: '10' })}`,
    );
    const student = found.items.find((s) => s.admissionNo.toLowerCase() === no.toLowerCase());
    return student
      ? { id: student.id }
      : { error: `No current student with admission number ${no}` };
  } catch (error) {
    return { error: errorMessage(error) };
  }
}

const text = (form: FormData, name: string) => String(form.get(name) ?? '').trim();
const optional = (form: FormData, name: string) => text(form, name) || undefined;

/** Runs an API call and turns a failure into { error } for the form. */
async function attempt(call: () => Promise<unknown>): Promise<FormState | null> {
  try {
    await call();
    return null;
  } catch (error) {
    return { error: errorMessage(error) };
  }
}

// --- Registers -----------------------------------------------------------------------------------

/**
 * Saves a section's register. Each student row has radio buttons named "status_<studentId>"
 * and a remark field "remark_<studentId>". All rows are sent; the API keeps only real changes
 * (as new versions) and needs a reason for a past day.
 */
export async function saveRegister(
  classId: string,
  date: string,
  period: number,
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const entries = [...form.keys()]
    .filter((key) => key.startsWith('status_'))
    .map((key) => {
      const studentId = key.slice('status_'.length);
      const remark = text(form, `remark_${studentId}`);
      return { studentId, status: String(form.get(key)), remark: remark || undefined };
    });
  let result: { marked: number; changed: number };
  try {
    result = await api('/attendance/markings', {
      method: 'POST',
      body: {
        classId,
        date,
        period: period || undefined,
        entries,
        reason: optional(form, 'reason'),
      },
    });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  revalidatePath('/attendance');
  revalidatePath('/attendance/mark');
  if (result.marked === 0 && result.changed === 0) return { success: 'Nothing changed.' };
  return {
    success: `Saved: ${result.marked} marked${result.changed ? `, ${result.changed} changed` : ''}.`,
  };
}

/** "Mark all present" for the chosen sections that are not marked yet on a day. */
export async function bulkMark(_previous: FormState, form: FormData): Promise<FormState> {
  const classIds = form.getAll('classIds').map(String).filter(Boolean);
  if (classIds.length === 0) return { error: 'Choose at least one section' };
  let result: { marked: number };
  try {
    result = await api('/attendance/markings/bulk', {
      method: 'POST',
      body: {
        classIds,
        date: text(form, 'date'),
        period: Number(text(form, 'period')) || undefined,
        status: (text(form, 'status') || 'PRESENT') as AttendanceStatus,
      },
    });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  revalidatePath('/attendance');
  return { success: `Marked ${result.marked} student(s) in ${classIds.length} section(s).` };
}

// --- Settings, periods, working days, shifts -----------------------------------------------------

/** The organization's rules (no branch) or one branch's overrides (empty = use the organization's). */
export async function saveAttendanceRules(
  branchId: string | null,
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  // For a branch, "inherit" sends null: the branch uses the organization's value again.
  const pick = (name: string) => {
    const value = text(form, name);
    if (value === 'inherit') return null;
    return value === '' ? undefined : value;
  };
  const number = (name: string) => {
    const value = pick(name);
    return value === null || value === undefined ? value : Number(value);
  };
  const channels = form.getAll('alertChannels').map(String);
  const days = form.getAll('weeklyOffDays').map(Number);
  const body: Record<string, unknown> = {
    branchId: branchId ?? undefined,
    markingMode: pick('markingMode'),
    lockDays: number('lockDays'),
    threshold: number('threshold'),
    mergeRule: pick('mergeRule'),
    duplicateWindowMinutes: number('duplicateWindowMinutes'),
    allowBiometricOnHoliday:
      pick('allowBiometricOnHoliday') === null
        ? null
        : pick('allowBiometricOnHoliday') === undefined
          ? undefined
          : pick('allowBiometricOnHoliday') === 'true',
    timeZone: branchId ? undefined : optional(form, 'timeZone'),
  };
  if (branchId) {
    body.alertChannels = form.get('ownChannels') === 'on' ? channels : null;
    body.weeklyOffDays = form.get('ownWeeklyOff') === 'on' ? days : null;
  } else {
    body.alertChannels = channels;
  }
  const failed = await attempt(() => api('/attendance/settings', { method: 'PUT', body }));
  if (failed) return failed;
  revalidatePath('/attendance/settings');
  return { success: branchId ? "Saved the branch's rules." : "Saved the organization's rules." };
}

export async function addPeriod(
  branchId: string,
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const failed = await attempt(() =>
    api('/attendance/periods', {
      method: 'POST',
      body: {
        branchId,
        number: Number(text(form, 'number')),
        name: text(form, 'name'),
        startsAt: text(form, 'startsAt'),
        endsAt: text(form, 'endsAt'),
        slotType: text(form, 'slotType') || 'CLASS',
        trackBiometric: form.get('trackBiometric') === 'on',
        graceMinutes: Number(text(form, 'graceMinutes') || 10),
      },
    }),
  );
  if (failed) return failed;
  revalidatePath('/attendance/settings');
  return { success: `Added ${text(form, 'name')}.` };
}

export async function deletePeriod(id: string, name: string): Promise<FormState> {
  const failed = await attempt(() => api(`/attendance/periods/${id}`, { method: 'DELETE' }));
  if (failed) return failed;
  revalidatePath('/attendance/settings');
  return { success: `Deleted ${name}.` };
}

export async function setWorkingDay(
  branchId: string,
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const working = text(form, 'working') === 'yes';
  const allowBiometric = !working && form.get('allowBiometric') === 'on';
  const failed = await attempt(() =>
    api('/attendance/working-days', {
      method: 'PUT',
      body: {
        branchId,
        date: text(form, 'date'),
        working,
        allowBiometric,
        note: text(form, 'note'),
      },
    }),
  );
  if (failed) return failed;
  revalidatePath('/attendance/settings');
  return {
    success: `${text(form, 'date')} is now ${working ? 'an extra working day' : 'a day without attendance'}.`,
  };
}

export async function markBandhDay(
  branchId: string,
  date: string,
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  let result: { markedHoliday: number };
  try {
    result = await api('/attendance/bandh', {
      method: 'POST',
      body: { branchId, date, reason: optional(form, 'reason') },
    });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  revalidatePath('/attendance');
  return {
    success: `Marked ${result.markedHoliday} unmarked student(s) as Holiday (existing Present marks kept).`,
  };
}

export async function deleteWorkingDay(id: string): Promise<FormState> {
  const failed = await attempt(() => api(`/attendance/working-days/${id}`, { method: 'DELETE' }));
  if (failed) return failed;
  revalidatePath('/attendance/settings');
  return { success: 'Removed the exception; the usual calendar applies again.' };
}

export async function addShift(
  branchId: string,
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const failed = await attempt(() =>
    api('/attendance/shifts', {
      method: 'POST',
      body: {
        branchId,
        name: text(form, 'name'),
        appliesTo: text(form, 'appliesTo'),
        startsAt: text(form, 'startsAt'),
        endsAt: text(form, 'endsAt'),
        graceMinutes: Number(text(form, 'graceMinutes')),
        halfDayAfterMinutes: Number(text(form, 'halfDayAfterMinutes')),
        earlyLeaveMinutes: Number(text(form, 'earlyLeaveMinutes')),
        minFullDayMinutes: Number(text(form, 'minFullDayMinutes')),
        isDefault: form.get('isDefault') === 'on',
      },
    }),
  );
  if (failed) return failed;
  revalidatePath('/attendance/settings');
  return { success: `Added the shift "${text(form, 'name')}".` };
}

export async function deleteShift(id: string, name: string): Promise<FormState> {
  const failed = await attempt(() => api(`/attendance/shifts/${id}`, { method: 'DELETE' }));
  if (failed) return failed;
  revalidatePath('/attendance/settings');
  return { success: `Deleted the shift "${name}".` };
}

// --- Staff ---------------------------------------------------------------------------------------

export async function checkIn(_previous: FormState, form: FormData): Promise<FormState> {
  let result: { status: AttendanceStatus; note: string | null };
  try {
    result = await api('/attendance/staff/check-in', {
      method: 'POST',
      body: { branchId: optional(form, 'branchId') },
    });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  revalidatePath('/attendance/me');
  revalidatePath('/');
  return { success: `Checked in.${result.note ? ` ${result.note}.` : ''}` };
}

export async function checkOut(): Promise<FormState> {
  const failed = await attempt(() => api('/attendance/staff/check-out', { method: 'POST' }));
  if (failed) return failed;
  revalidatePath('/attendance/me');
  revalidatePath('/');
  return { success: 'Checked out. See you tomorrow.' };
}

/** A branch admin marks the staff of a branch for a day ("status_<userId>", times, remark). */
export async function saveStaffDay(
  branchId: string,
  date: string,
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const entries = [...form.keys()]
    .filter((key) => key.startsWith('status_'))
    .filter((key) => text(form, key))
    .map((key) => {
      const userId = key.slice('status_'.length);
      return {
        userId,
        status: text(form, key),
        checkIn: optional(form, `in_${userId}`),
        checkOut: optional(form, `out_${userId}`),
        remark: optional(form, `remark_${userId}`),
      };
    });
  if (entries.length === 0) return { error: 'Choose a status for at least one person' };
  let result: { marked: number; changed: number };
  try {
    result = await api('/attendance/staff/markings', {
      method: 'POST',
      body: { branchId, date, entries, reason: optional(form, 'reason') },
    });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  revalidatePath('/attendance/staff');
  return {
    success: `Saved: ${result.marked} marked${result.changed ? `, ${result.changed} changed` : ''}.`,
  };
}

// --- Leave ---------------------------------------------------------------------------------------

/** Leave for yourself (person STAFF) or for a student (a letter from the parent). */
export async function requestLeave(_previous: FormState, form: FormData): Promise<FormState> {
  const person = text(form, 'person') || 'STAFF';
  // A student's letter is entered by admission number; the API needs the student's id.
  let studentId = '';
  if (person === 'STUDENT') {
    const found = await studentByAdmissionNo(text(form, 'admissionNo'));
    if ('error' in found) return found;
    studentId = found.id;
  }
  const failed = await attempt(() =>
    api('/attendance/leave-requests', {
      method: 'POST',
      body: {
        person,
        studentId: person === 'STUDENT' ? studentId : undefined,
        branchId: optional(form, 'branchId'),
        fromDate: text(form, 'fromDate'),
        toDate: text(form, 'toDate') || text(form, 'fromDate'),
        halfDay: form.get('halfDay') === 'on',
        reason: text(form, 'reason'),
      },
    }),
  );
  if (failed) return failed;
  revalidatePath('/attendance/leave');
  revalidatePath('/attendance/me');
  return { success: 'Leave request sent. You will see the answer here.' };
}

export async function decideLeave(
  id: string,
  decision: 'approve' | 'reject' | 'cancel',
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const failed = await attempt(() =>
    api(`/attendance/leave-requests/${id}/${decision}`, {
      method: 'POST',
      body: decision === 'cancel' ? {} : { note: optional(form, 'note') },
    }),
  );
  if (failed) return failed;
  revalidatePath('/attendance/leave');
  revalidatePath('/attendance/me');
  const words = { approve: 'Approved', reject: 'Rejected', cancel: 'Cancelled' } as const;
  return { success: `${words[decision]} the leave request.` };
}

// --- Import --------------------------------------------------------------------------------------

const IMPORT_COLUMNS = ['admissionNo', 'date', 'status', 'period', 'remark'];

function describe(problems: AttendanceImportProblem[]): string {
  const first = problems
    .slice(0, 3)
    .map((p) => `row ${p.row}: ${p.problem}`)
    .join('; ');
  return problems.length > 3 ? `${first}; and ${problems.length - 3} more` : first;
}

/** "Check the file" (nothing saved) or "Import attendance" (saves the valid rows). */
export async function importAttendance(_previous: FormState, form: FormData): Promise<FormState> {
  const file = form.get('file');
  if (!text(form, 'branchId')) return { error: 'Choose the branch' };
  if (!(file instanceof File) || file.size === 0) return { error: 'Choose a CSV file' };
  if (file.size > 5_000_000) return { error: 'The file is too big (5 MB at most)' };
  const rows = parseCsv(await file.text(), IMPORT_COLUMNS);
  if (rows.length === 0) return { error: 'The file has no rows under its header' };
  if (rows.length > 5000) return { error: 'At most 5000 rows per file; split the file' };
  const dryRun = form.get('intent') !== 'import';
  let result: AttendanceImportResult;
  try {
    result = await api<AttendanceImportResult>('/attendance/imports', {
      method: 'POST',
      body: {
        branchId: text(form, 'branchId'),
        fileName: file.name,
        dryRun,
        rows: rows.map((r) => ({
          admissionNo: r.admissionNo ?? '',
          date: r.date ?? '',
          status: r.status ?? '',
          period: r.period || undefined,
          remark: r.remark || undefined,
        })),
      },
    });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  const excluded = result.excluded.length
    ? ` ${result.excluded.length} row(s) will be left out: ${describe(result.excluded)}.`
    : '';
  if (result.dryRun) {
    if (result.valid === 0)
      return { error: `Checked ${result.total} row(s): none can be saved.${excluded}` };
    return {
      success: `Checked ${result.total} row(s): ${result.valid} can be saved, nothing saved yet. Click "Import attendance" to save them.${excluded}`,
    };
  }
  revalidatePath('/attendance');
  await flash(`${result.code}: saved ${result.saved} of ${result.total} row(s).`);
  redirect(`/attendance/imports/${result.id}`);
}

// --- Devices -------------------------------------------------------------------------------------

/** Adds a device; the key is shown once, on the next page. */
export async function addDevice(_previous: FormState, form: FormData): Promise<FormState> {
  const protocol = text(form, 'protocol');
  const isPull = protocol === 'SOAP_XML' || protocol === 'JSON_REST';
  let result: { id: string; deviceKey: string; name: string };
  try {
    result = await api('/attendance/devices', {
      method: 'POST',
      body: {
        branchId: text(form, 'branchId'),
        name: text(form, 'name'),
        serialNo: text(form, 'serialNo'),
        kind: text(form, 'kind'),
        protocol,
        syncMode: isPull ? 'PULL' : 'PUSH',
        ...(isPull
          ? {
              pullUrl: text(form, 'pullUrl') || undefined,
              apiUsername: text(form, 'apiUsername') || undefined,
              apiPassword: text(form, 'apiPassword') || undefined,
              autoMapByAdmissionNo: form.get('autoMapByAdmissionNo') === 'on',
            }
          : {}),
      },
    });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  revalidatePath('/attendance/devices');
  return {
    success: isPull
      ? `Added ${result.name} (${protocol} Pull). Its punches are read by themselves every few minutes.`
      : protocol === 'ICLOCK'
        ? `Added ${result.name}. Point the device's server address at this API; it is known by its serial number.`
        : `Added ${result.name}. Its key (shown only now, copy it into the device): ${result.deviceKey}`,
  };
}

export async function newDeviceKey(id: string, name: string): Promise<FormState> {
  let result: { deviceKey: string };
  try {
    result = await api(`/attendance/devices/${id}/new-key`, { method: 'POST' });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  return {
    success: `New key for ${name} (shown only now; the old key stops working): ${result.deviceKey}`,
  };
}

export async function setDeviceActive(id: string, isActive: boolean): Promise<FormState> {
  const failed = await attempt(() =>
    api(`/attendance/devices/${id}`, { method: 'PATCH', body: { isActive } }),
  );
  if (failed) return failed;
  revalidatePath('/attendance/devices');
  return { success: isActive ? 'The device is on again.' : 'The device is switched off.' };
}

export async function deleteDevice(id: string, name: string): Promise<FormState> {
  const failed = await attempt(() => api(`/attendance/devices/${id}`, { method: 'DELETE' }));
  if (failed) return failed;
  revalidatePath('/attendance/devices');
  return { success: `Deleted ${name}.` };
}

export async function addDeviceUser(
  branchId: string,
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const person = text(form, 'person');
  let studentId: string | undefined;
  if (person === 'STUDENT') {
    const found = await studentByAdmissionNo(text(form, 'admissionNo'));
    if ('error' in found) return found;
    studentId = found.id;
  }
  const failed = await attempt(() =>
    api('/attendance/device-users', {
      method: 'POST',
      body: {
        branchId,
        deviceUserId: text(form, 'deviceUserId'),
        person,
        studentId,
        userId: person === 'STAFF' ? text(form, 'userId') : undefined,
      },
    }),
  );
  if (failed) return failed;
  revalidatePath('/attendance/devices');
  return {
    success: `Device user ${text(form, 'deviceUserId')} is mapped; waiting punches were processed.`,
  };
}

export async function removeDeviceUser(id: string, deviceUserId: string): Promise<FormState> {
  const failed = await attempt(() => api(`/attendance/device-users/${id}`, { method: 'DELETE' }));
  if (failed) return failed;
  revalidatePath('/attendance/devices');
  return { success: `Removed the mapping of device user ${deviceUserId}.` };
}

// --- Alerts --------------------------------------------------------------------------------------

export async function runAlerts(branchId: string | null): Promise<FormState> {
  let result: { alerts: number };
  try {
    result = await api(`/attendance/alerts/run${branchId ? `?branchId=${branchId}` : ''}`, {
      method: 'POST',
    });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  revalidatePath('/attendance/alerts');
  return {
    success: result.alerts
      ? `Sent ${result.alerts} new alert(s).`
      : 'No new alerts: everyone under the threshold already had one this month.',
  };
}

/** Lightweight cached version check (hits backend RAM cache, zero DB queries). */
export async function getDeviceLogsVersion(branchId: string): Promise<{ version: number } | null> {
  try {
    return await api<{ version: number }>(
      `/attendance/devices/logs-status?branchId=${encodeURIComponent(branchId)}`,
    );
  } catch {
    return null;
  }
}

/** Fetches branch punch logs (today from cache/DB, or a past day from server archive). */
export async function fetchBranchPunches(branchId: string, date?: string): Promise<Punch[] | null> {
  try {
    const qs = new URLSearchParams({ branchId });
    if (date) qs.set('date', date);
    return await api<Punch[]>(`/attendance/punches?${qs}`);
  } catch {
    return null;
  }
}

/** Lists archived past dates, earliest `minDate`, and holiday-aware `lastWorkingDay`. */
export async function fetchArchivedPunchDays(branchId: string): Promise<{
  days: string[];
  minDate: string;
  lastWorkingDay: string;
  today: string;
} | null> {
  try {
    return await api(`/attendance/punches/archive-days?branchId=${encodeURIComponent(branchId)}`);
  } catch {
    return null;
  }
}

/** Fetches the latest device list and online/offline status for a branch. */
export async function fetchBranchDevices(branchId: string): Promise<AttendanceDevice[] | null> {
  try {
    return await api<AttendanceDevice[]>(
      `/attendance/devices?branchId=${encodeURIComponent(branchId)}`,
    );
  } catch {
    return null;
  }
}
