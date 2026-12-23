/**
 * /evaluation/report-cards: how report cards look (backend ADR-0037, ADR-0043): title, texts,
 * signature lines, brand color, watermark, the logo, and each branch's signature and stamp, with
 * a live preview (workspace.tsx). Report cards are printed from an exam's page or results.
 */
import {
  ActionForm,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Field,
  FileInput,
  PageHeader,
} from '@eduplatform/ui';
import { api } from '../../../../lib/api';
import { can, canAt, getMe } from '../../../../lib/me';
import type { BranchImages, ReportCardSettings } from '../../../../lib/types';
import { removeBranchImage, removeLogo, uploadBranchImage, uploadLogo } from '../actions';
import { ReportCardWorkspace } from './workspace';

export default async function ReportCardSettingsPage() {
  const me = await getMe();
  const [settings, branches] = await Promise.all([
    api<ReportCardSettings>('/report-card-settings'),
    can(me, 'evaluation.settings.update')
      ? api<BranchImages[]>('/report-card-settings/branches')
      : [],
  ]);
  const canChange = canAt(me, 'evaluation.settings.update', {});
  // Another number on every load, so a replaced picture is not shown from the browser's cache.
  const version = Date.now();

  return (
    <>
      <PageHeader
        title="Report cards"
        description="How report cards look. Print them from an exam: one student from its results, a section, or the whole exam."
      />
      <ReportCardWorkspace
        settings={settings}
        branches={branches}
        canChange={canChange}
        version={version}
      >
        <Card>
          <CardHeader>
            <CardTitle>Logo</CardTitle>
          </CardHeader>
          <CardContent>
            <ImageForms
              id="logo"
              name="logo"
              src={settings.hasLogo ? `/evaluation/report-cards/logo?v=${version}` : null}
              upload={canChange ? uploadLogo : null}
              remove={removeLogo}
            />
          </CardContent>
        </Card>
        {branches.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Principal&apos;s signature and stamp</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3">
              <p className="text-sm text-muted-foreground">
                Printed on the report cards of the branch&apos;s students. A PNG with a transparent
                background looks best.
              </p>
              {branches.map((b, i) => (
                <details key={b.branchId} open={i === 0} className="rounded-xl border p-3">
                  <summary className="cursor-pointer text-sm font-medium">
                    {b.name}
                    <span className="ml-2 font-normal text-muted-foreground">
                      {[b.hasSignature && 'signature', b.hasStamp && 'stamp']
                        .filter(Boolean)
                        .join(' and ') || 'none yet'}
                    </span>
                  </summary>
                  <div className="mt-3 grid gap-5 sm:grid-cols-2">
                    {(['signature', 'stamp'] as const).map((image) => (
                      <div key={image} className="min-w-0">
                        <h3 className="mb-2 text-sm font-medium capitalize">{image}</h3>
                        <ImageForms
                          id={`${image}-${b.branchId}`}
                          name={`${image} of ${b.name}`}
                          src={
                            (image === 'signature' ? b.hasSignature : b.hasStamp)
                              ? `/evaluation/report-cards/branches/${b.branchId}/${image}?v=${version}`
                              : null
                          }
                          upload={uploadBranchImage.bind(null, b.branchId, image)}
                          remove={removeBranchImage.bind(null, b.branchId, image)}
                        />
                      </div>
                    ))}
                  </div>
                </details>
              ))}
            </CardContent>
          </Card>
        )}
      </ReportCardWorkspace>
    </>
  );
}

/** One picture: what is saved, a form to replace it, and a button to remove it. */
function ImageForms({
  id,
  name,
  src,
  upload,
  remove,
}: {
  id: string;
  /** In the questions, e.g. "stamp of Kakinada". */
  name: string;
  /** null = none saved. */
  src: string | null;
  /** null = may only look. */
  upload: typeof uploadLogo | null;
  remove: typeof removeLogo;
}) {
  return (
    <div className="grid gap-3">
      {src ? (
        <img
          src={src}
          alt={`Saved ${name}`}
          className="h-20 max-w-full justify-self-start rounded border bg-white object-contain p-1"
        />
      ) : (
        <p className="text-sm text-muted-foreground">None yet.</p>
      )}
      {upload && (
        <ActionForm
          action={upload}
          submitLabel={src ? 'Replace' : 'Upload'}
          submitVariant="outline"
          submitSize="sm"
          className="gap-2"
          resetOnSuccess
        >
          <Field label="PNG or JPG, at most 5 MB" htmlFor={id}>
            <FileInput id={id} name="file" accept="image/png,image/jpeg" required />
          </Field>
        </ActionForm>
      )}
      {upload && src && (
        <ActionForm
          action={remove}
          submitLabel="Remove"
          confirmMessage={`Remove the ${name} from report cards?`}
          submitVariant="ghost"
          submitSize="sm"
        />
      )}
    </div>
  );
}
