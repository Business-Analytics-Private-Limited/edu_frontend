/**
 * /evaluation/public-exams/types/:id: edit a public exam: name, kind and papers (backend
 * ADR-0042). A paper that already has marks can't be removed, and its maximum can't go below them.
 */
import { Card, CardContent, CardHeader, CardTitle, PageHeader } from '@eduplatform/ui';
import { notFound } from 'next/navigation';
import { api } from '../../../../../../lib/api';
import type { PublicExamType } from '../../../../../../lib/types';
import { PublicExamTypeForm } from '../type-form';

export default async function EditPublicExamTypePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const type = (await api<PublicExamType[]>('/public-exam-types')).find((t) => t.id === id);
  if (!type) notFound();
  return (
    <>
      <PageHeader
        back={{ href: '/evaluation/public-exams/types', label: 'Back to exams and papers' }}
        title={type.name}
        description={`${type.code} · ${type.resultCount} result(s)`}
      />
      <Card className="max-w-xl">
        <CardHeader>
          <CardTitle>Name and papers</CardTitle>
        </CardHeader>
        <CardContent>
          <PublicExamTypeForm type={type} />
        </CardContent>
      </Card>
    </>
  );
}
