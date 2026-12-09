'use client';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import type { Step } from '@prisma/client';
import type { Overall, RuleResult } from '@/lib/eligibility';
import { IntakeForm, type IntakeDoc } from './intake';
import { VisitForm } from './visit';
import { DecisionForm, EligibilityForm } from './outcome';
import { useRequest } from './request';
import { Feedback } from './form-fields';
import type { z } from 'zod';
import type { intake } from '@/lib/validation';

export function CaseForm({ id, version, step, profile, documents, missing, results, overall }: {
  id: string; version: number; step: Step;
  profile: Omit<z.infer<typeof intake>, 'documents' | 'task' | 'version'>;
  documents: IntakeDoc[]; missing: string[]; results: RuleResult[]; overall: Overall;
}) {
  const router = useRouter();
  const props = { id, version, onSaved: () => { router.refresh(); window.scrollTo(0, 0); } };
  if (step === 'INTAKE') return <IntakeForm {...props} profile={profile} documents={documents} missing={missing}/>;
  if (step === 'FIELD_VISIT') return <VisitForm {...props}/>;
  if (step === 'ELIGIBILITY') return <EligibilityForm {...props} results={results} overall={overall}/>;
  return <DecisionForm {...props} overall={overall}/>;
}
export function Resubmit({ id, version }: { id: string; version: number }) {
  const router = useRouter();
  const t = useTranslations();
  const request = useRequest();
  return <div className="stack"><button className="primary" disabled={request.pending} onClick={async () => {
    if (await request.send('change/' + id, { task: 'resubmit', version })) router.refresh();
  }}>{t(request.pending ? 'loading' : 'resubmit')}</button><Feedback {...request}/></div>;
}
