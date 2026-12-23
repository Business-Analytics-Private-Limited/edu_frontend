/** /evaluation/report-cards/branches/:branchId/signature|stamp: a branch's image (ADR-0043). */
import { apiDownload } from '../../../../../../../lib/api';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ branchId: string; image: string }> },
) {
  const { branchId, image } = await params;
  return apiDownload(
    `/report-card-settings/branches/${encodeURIComponent(branchId)}/${encodeURIComponent(image)}`,
  );
}
