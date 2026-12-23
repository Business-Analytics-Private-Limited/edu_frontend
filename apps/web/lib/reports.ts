/**
 * Which reports the organization has: its type decides (backend ADR-0043, `report-types.ts`),
 * e.g. an engineering college has no progress reports. Menus, links and buttons of the others are
 * hidden; the API refuses them too.
 *
 *   const reports = await getReports();
 *   reports.consolidated && <…/>
 */
import 'server-only';
import { unstable_rethrow } from 'next/navigation';
import { cache } from 'react';
import { api } from './api';
import { can, getMe } from './me';
import type { Reports, ReportCardSettings } from './types';

const NONE: Reports = {
  reportCard: false,
  internalExams: false,
  consolidated: false,
  progressReport: false,
};

/** Asked once per page load, however many components call it. */
export const getReports = cache(async (): Promise<Reports> => {
  const me = await getMe();
  if (!me.enabledModules.includes('evaluation') || !can(me, 'evaluation.exam.view')) return NONE;
  try {
    return (await api<ReportCardSettings>('/report-card-settings')).reports;
  } catch (error) {
    unstable_rethrow(error); // a redirect to login goes on
    return NONE; // the Evaluation service is down: the other pages still work
  }
});
