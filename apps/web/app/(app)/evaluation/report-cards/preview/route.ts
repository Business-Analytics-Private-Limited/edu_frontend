/**
 * POST /evaluation/report-cards/preview: a sample report card with the settings as typed, as a
 * PDF (backend ADR-0043). Nothing is saved. The token stays on the server.
 */
import { apiDownload } from '../../../../../lib/api';

export async function POST(request: Request) {
  return apiDownload('/report-card-settings/preview', await request.json().catch(() => ({})));
}
