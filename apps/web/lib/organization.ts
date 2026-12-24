/**
 * The organization's time zone, and which day it is there now. For staff pages (parents and
 * students get the time zone with their student: PortalStudent.organization.timeZone).
 *
 *   const timeZone = await getTimeZone();     'Asia/Kolkata'
 *   const today = await getToday();           '2026-12-03'
 *
 * Asked once per page load (React's cache), however many components call it.
 */
import 'server-only';
import { cache } from 'react';
import { api } from './api';
import { todayIn } from './dates';
import type { OrganizationSettings } from './types';

export const getTimeZone = cache(
  async () => (await api<OrganizationSettings>('/organization/settings')).timeZone,
);

export async function getToday(): Promise<string> {
  return todayIn(await getTimeZone());
}
