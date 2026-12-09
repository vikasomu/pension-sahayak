import { notFound } from 'next/navigation';
import Link from 'next/link';
import { Check, ClipboardList, Clock3 } from 'lucide-react';
import { createTranslator } from 'next-intl';
import { z } from 'zod';
import { CaseForm, Resubmit } from '@/components/case-form';
import { getLocale, messages } from '@/lib/i18n';
import { requireUser } from '@/lib/page-user';
import { active, applicationFor, caseEligibility } from '@/lib/data';
import { docTypes, requiredDocs, steps } from '@/lib/domain';
import { confidence, docFields } from '@/lib/validation';
import { Timeline } from '@/components/timeline';

export default async function Application({ params }: { params: Promise<{ id: string }> }) {
  const [user, locale, { id }] = await Promise.all([requireUser(), getLocale(), params]);
  const record = await applicationFor(user, id);
  if (!record) notFound();
  const t = createTranslator({ locale, messages: messages[locale] });
  const current = steps.indexOf(record.currentStep);
  const required = requiredDocs(record.pensionType);
  const missing = required.filter(type => !record.documents.some(doc => doc.type === type));
  const gender = z.enum(['F', 'M', 'X']).nullable().catch(null).parse(record.gender);
  const documents = record.documents.map(doc => ({
    type: z.enum(docTypes).parse(doc.type), fileUrl: doc.fileUrl, fields: docFields.parse(doc.extractedJson),
    confidence: confidence.safeParse(doc.confidenceJson).data ?? {}, token: null,
  }));
  const profile = { applicantName: record.applicantName, dob: record.dob?.toISOString().slice(0, 10) ?? null, address: record.address,
    gender, delhiResidencyYears: record.delhiResidencyYears, income: record.income, otherPension: record.otherPension,
    bankLinked: record.bankLinked, bankSingle: record.bankSingle, bankDelhi: record.bankDelhi };
  const { results, overall } = caseEligibility(record);
  return <div className="case-layout">
    <div className="stack">
      <section className="page-heading"><Link className="eyebrow" href="/applications"><ClipboardList size={16}/>{t('applications')}</Link>
        <div className="case-heading"><div><span className="ref">{record.refNo}</span><h1>{record.applicantName}</h1>
          <p className="muted">{t(record.pensionType)} · {t('ward', { ward: record.ward })}</p></div>
          <span className="pill ok">{t(record.status)}</span></div>
        {record.resubmitted && <p className="pill risk">{t('resubmitted')}</p>}
      </section>
      <ol className="stepper">{steps.map((step, index) => <li key={step} aria-current={index === current ? 'step' : undefined}>
        <span>{index < current ? <Check size={16}/> : index + 1}</span>{t(step)}</li>)}</ol>
      {active(record) ? <CaseForm key={record.version} id={id} version={record.version} step={record.currentStep} profile={profile}
        documents={documents} missing={missing} results={results} overall={overall}/>
        : <div className="panel stack"><h2>{t(record.status)}</h2>
          {record.decisions[0] && <p>{record.decisions[0].finalMessage}</p>}
          {record.returnReason && <p>{t('reason')} · {record.returnReason}</p>}
          {record.status === 'RETURNED' && user.role === 'ADMIN' && <Resubmit id={id} version={record.version}/>}
        </div>}
    </div>
    <aside className="stack"><h2 className="aside-heading"><Clock3 size={21}/>{t('timeline')}</h2><Timeline events={record.audits} locale={locale}/></aside>
  </div>;
}
