/**
 * /attendance/report/download?kind=&format=csv|xlsx|pdf&… : passes an attendance report file from
 * the API to the browser, with the user's token (which never reaches the browser). The API checks
 * "attendance.report.export".
 */
import { apiDownload } from '../../../../../lib/api';

const KINDS = [
  'daily',
  'monthly-register',
  'student-percentage',
  'class-summary',
  'staff',
  'defaulters',
];

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const kind = params.get('kind') ?? '';
  if (!KINDS.includes(kind)) return new Response('Unknown report', { status: 404 });
  params.delete('kind');
  return apiDownload(`/attendance/reports/${kind}?${params}`);
}
