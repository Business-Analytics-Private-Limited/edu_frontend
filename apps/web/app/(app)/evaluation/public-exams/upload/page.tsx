/**
 * /evaluation/public-exams/upload: upload a CSV of official results of one public exam (backend
 * ADR-0042). "Check the file" saves nothing; "Upload results" saves the valid rows. Each exam has
 * a sample file with its own paper columns. The branch and section are the student's own in
 * the chosen year. Uploading a student again replaces their result.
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
  Select,
} from '@eduplatform/ui';
import { Download } from 'lucide-react';
import Link from 'next/link';
import { api } from '../../../../../lib/api';
import { getToday } from '../../../../../lib/organization';
import { can, getMe } from '../../../../../lib/me';
import type { AcademicYear, PublicExamType } from '../../../../../lib/types';
import { startingYearId } from '../../../../../lib/years';
import { uploadPublicResults } from '../actions';

export default async function UploadPublicResultsPage() {
  const me = await getMe();
  const [allTypes, years] = await Promise.all([
    api<PublicExamType[]>('/public-exam-types'),
    can(me, 'academic.year.view') ? api<AcademicYear[]>('/academic-years') : [],
  ]);
  const types = allTypes.filter((t) => t.isActive);

  return (
    <>
      <PageHeader
        back={{ href: '/evaluation/public-exams', label: 'Back to public exams' }}
        title="Upload public exam results"
        description="One file per exam and academic year."
      />
      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>The file</CardTitle>
          </CardHeader>
          <CardContent>
            {types.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No public exams yet.{' '}
                <Link
                  href="/evaluation/public-exams/types"
                  className="text-primary hover:underline"
                >
                  Add the exams and their papers
                </Link>{' '}
                first.
              </p>
            ) : (
              <ActionForm
                action={uploadPublicResults}
                submitLabel="Check the file"
                submitName="intent"
                submitValue="check"
                submitVariant="outline"
                secondary={{
                  label: 'Upload results',
                  name: 'intent',
                  value: 'upload',
                  variant: 'default',
                }}
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Exam *" htmlFor="typeId">
                    <Select id="typeId" name="typeId" required defaultValue="">
                      <option value="">Choose the exam…</option>
                      {types.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field
                    label="Academic year *"
                    htmlFor="academicYearId"
                    hint="The year the students wrote it"
                  >
                    <Select
                      id="academicYearId"
                      name="academicYearId"
                      required
                      defaultValue={startingYearId(years, await getToday()) ?? ''}
                    >
                      <option value="">Choose the year…</option>
                      {years.map((y) => (
                        <option key={y.id} value={y.id}>
                          {y.name}
                        </option>
                      ))}
                    </Select>
                  </Field>
                </div>
                <Field label="CSV file *" htmlFor="file" hint="Up to 5000 rows">
                  <FileInput id="file" name="file" accept=".csv,text/csv" required />
                </Field>
              </ActionForm>
            )}
          </CardContent>
        </Card>
        <Card className="min-w-0 lg:col-span-2">
          <CardHeader>
            <CardTitle>How to fill it in</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 text-sm">
            {types.length > 0 && (
              <div className="grid gap-1">
                <p className="font-medium">Sample files</p>
                {types.map((t) => (
                  <a
                    key={t.id}
                    href={`/evaluation/public-exams/types/${t.id}/template`}
                    className="inline-flex items-center gap-2 text-primary hover:underline"
                  >
                    <Download className="size-4" /> {t.name}
                  </a>
                ))}
              </div>
            )}
            <ul className="grid list-disc gap-1 pl-5 text-muted-foreground">
              <li>
                The admission number finds the student. Their branch and section in that year are
                filled in by themselves.
              </li>
              <li>
                One column per paper, by its code or name. <code>AB</code> means absent; an empty
                box means the student has no such paper (Maths for a BiPC student).
              </li>
              <li>
                Total, out of and percentage may be left out: they are worked out. When they are in
                the file, the file&apos;s values are kept.
              </li>
              <li>Hall ticket, grade, result, rank, category rank and category are optional.</li>
              <li>
                Rows with a problem are left out and listed with the reason; the others are saved.
                Uploading a student again replaces the earlier result.
              </li>
            </ul>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
