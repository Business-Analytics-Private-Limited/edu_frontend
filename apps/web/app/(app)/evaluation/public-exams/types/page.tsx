/**
 * /evaluation/public-exams/types: the public exams whose results the organization keeps, each
 * with its papers and maximum marks (backend ADR-0042). "Add the usual ones" adds the common +2
 * exams in one step. One with results can be switched off but not deleted.
 * Changing needs "evaluation.settings.update" for the whole organization.
 */
import {
  ActionForm,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  PageHeader,
  Table,
  TableHead,
  Td,
  Th,
} from '@eduplatform/ui';
import Link from 'next/link';
import { api } from '../../../../../lib/api';
import { canAt, getMe } from '../../../../../lib/me';
import type { PublicExamType } from '../../../../../lib/types';
import { addUsualPublicExams, deletePublicExamType, setPublicExamTypeActive } from '../actions';
import { STAGES } from '../labels';
import { PublicExamTypeForm } from './type-form';

export default async function PublicExamTypesPage() {
  const me = await getMe();
  const types = await api<PublicExamType[]>('/public-exam-types');
  const canChange = canAt(me, 'evaluation.settings.update', {});

  return (
    <>
      <PageHeader
        back={{ href: '/evaluation/public-exams', label: 'Back to public exams' }}
        title="Public exams and their papers"
        description="Boards change maximum marks from time to time: check them before uploading results."
        actions={
          canChange && (
            <ActionForm
              action={addUsualPublicExams}
              submitLabel="Add the usual ones"
              submitVariant="outline"
              confirmMessage="Add Jr Inter IPE, betterment, Sr Inter IPE, JEE Main, JEE Advanced, EAMCET and NEET with their usual papers? Those you already have stay as they are."
            />
          )
        }
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="min-w-0 lg:col-span-2">
          <Table>
            <TableHead>
              <tr>
                <Th>Exam</Th>
                <Th className="text-right">Results</Th>
                <Th>Status</Th>
                <Th />
              </tr>
            </TableHead>
            <tbody>
              {types.length === 0 && (
                <tr>
                  <Td colSpan={4} className="py-8 text-center text-muted-foreground">
                    No public exams yet. &quot;Add the usual ones&quot; adds Jr and Sr IPE, JEE,
                    EAMCET and NEET.
                  </Td>
                </tr>
              )}
              {types.map((t) => (
                <tr key={t.id}>
                  <Td>
                    <span className="font-medium">{t.name}</span>
                    <span className="ml-2 font-mono text-xs text-muted-foreground">{t.code}</span>
                    <span className="block text-xs text-muted-foreground">{STAGES[t.stage]}</span>
                    <span className="block text-xs text-muted-foreground">
                      {t.papers.map((p) => `${p.code} ${p.maxMarks}`).join(' · ')}
                    </span>
                  </Td>
                  <Td className="text-right tabular-nums">{t.resultCount}</Td>
                  <Td>
                    <Badge variant={t.isActive ? 'success' : 'outline'}>
                      {t.isActive ? 'In use' : 'Switched off'}
                    </Badge>
                  </Td>
                  <Td className="text-right">
                    {canChange && (
                      <div className="flex flex-wrap justify-end gap-1">
                        <Button asChild variant="outline" size="sm">
                          <Link href={`/evaluation/public-exams/types/${t.id}`}>Edit</Link>
                        </Button>
                        <ActionForm
                          action={setPublicExamTypeActive.bind(null, t.id, !t.isActive)}
                          submitLabel={t.isActive ? 'Switch off' : 'Switch on'}
                          pendingLabel="…"
                          submitVariant="outline"
                          submitSize="sm"
                        />
                        {t.resultCount === 0 && (
                          <ActionForm
                            action={deletePublicExamType.bind(null, t.id)}
                            submitLabel="Delete"
                            pendingLabel="…"
                            confirmMessage={`Delete "${t.name}"?`}
                            submitVariant="destructive"
                            submitSize="sm"
                          />
                        )}
                      </div>
                    )}
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </div>
        {canChange && (
          <Card className="self-start">
            <CardHeader>
              <CardTitle>Add an exam</CardTitle>
            </CardHeader>
            <CardContent>
              <PublicExamTypeForm />
            </CardContent>
          </Card>
        )}
      </div>
    </>
  );
}
