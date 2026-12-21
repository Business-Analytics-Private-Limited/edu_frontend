'use server';
/**
 * Server actions of a student's portal page: a parent or student asks for leave (backend
 * ADR-0039). The branch approves or rejects it; the answer shows on the same page.
 */
import { revalidatePath } from 'next/cache';
import { api, errorMessage } from '../../../../lib/api';
import type { FormState } from '../../../../lib/types';

export async function askForLeave(
  studentId: string,
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const fromDate = String(form.get('fromDate') ?? '');
  try {
    await api(`/portal/students/${studentId}/leave-requests`, {
      method: 'POST',
      body: {
        fromDate,
        toDate: String(form.get('toDate') ?? '') || fromDate,
        halfDay: form.get('halfDay') === 'on',
        reason: String(form.get('reason') ?? '').trim(),
      },
    });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  revalidatePath(`/portal/students/${studentId}`);
  return { success: 'Leave request sent to the college. The answer will show here.' };
}
