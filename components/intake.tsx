'use client';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { AlertTriangle, FileText, Sparkles } from 'lucide-react';
import type { z } from 'zod';
import { fields, type docTypes } from '@/lib/domain';
import { mismatches } from '@/lib/mismatch';
import type { confidence, docFields, extraction, intake } from '@/lib/validation';
import { Choice, Confidence, ConfirmButton, Feedback, TextField } from './form-fields';
import { useRequest } from './request';

type Profile = Omit<z.infer<typeof intake>, 'documents' | 'task' | 'version'>;
export type IntakeDoc = {
  type: typeof docTypes[number]; fileUrl: string; fields: z.infer<typeof docFields>;
  confidence: Partial<z.infer<typeof confidence>>; token: string | null;
};
type Props = { id: string; version: number; profile: Profile; documents: IntakeDoc[]; missing: string[]; onSaved: () => void };
const numeric = (value: string) => value === '' ? null : Number(value);
const boolean = (value: string) => value === 'unknown' ? null : value === 'YES';
const displayBoolean = (value: boolean | null) => value === null ? 'unknown' : value ? 'YES' : 'NO';

export function IntakeForm({ id, version, profile: initial, documents: initialDocs, missing, onSaved }: Props) {
  const t = useTranslations();
  const [profile, setProfile] = useState(initial);
  const [documents, setDocuments] = useState(initialDocs);
  const [extracting, setExtracting] = useState<string | null>(null);
  const request = useRequest();
  const update = <K extends keyof Profile>(key: K, value: Profile[K]) => setProfile(previous => ({ ...previous, [key]: value }));
  const updateDoc = (type: IntakeDoc['type'], change: (doc: IntakeDoc) => IntakeDoc) =>
    setDocuments(previous => previous.map(doc => doc.type === type ? change(doc) : doc));
  const differences = mismatches(documents);
  return <form className="stack" onSubmit={async event => {
    event.preventDefault();
    const saved = await request.send('change/' + id, { task: 'intake', version, ...profile, documents: documents.map(({ type, fields, token }) => ({ type, fields, token })) });
    if (saved) onSaved();
  }}>
    <div className="panel stack">
      <h2>{t('profileDetails')}</h2><p className="muted">{t('syntheticOnly')}</p>
      <div className="form-grid">
        <TextField label="applicantName" required maxLength={120} value={profile.applicantName} onChange={e => update('applicantName', e.target.value)}/>
        <TextField label="address" required maxLength={250} value={profile.address} onChange={e => update('address', e.target.value)}/>
        <TextField label="dob" type="date" value={profile.dob ?? ''} onChange={e => update('dob', e.target.value || null)}/>
        <Choice label="gender" options={['unknown', 'F', 'M', 'X']} value={profile.gender ?? 'unknown'} change={value => update('gender', value === 'unknown' ? null : value as 'F' | 'M' | 'X')}/>
        <TextField label="residency" type="number" min={0} max={125} value={profile.delhiResidencyYears ?? ''} onChange={e => update('delhiResidencyYears', numeric(e.target.value))}/>
        <TextField label="income" type="number" min={0} max={10000000} value={profile.income ?? ''} onChange={e => update('income', numeric(e.target.value))}/>
        {(['otherPension', 'bankLinked', 'bankSingle', 'bankDelhi'] as const).map(key => <Choice key={key} label={key} options={['unknown','YES','NO']} value={displayBoolean(profile[key])} change={value => update(key, boolean(value))}/>)}
      </div>
    </div>
    <section className="panel stack">
      <h2>{t('documents')}</h2>
      {missing.length > 0 && <div className="warn"><AlertTriangle size={20}/><div><strong>{t('missingDocs')}</strong><p>{missing.map(type => t(type)).join(', ')}</p></div></div>}
      {differences.length > 0 && <section className="warn mismatch"><h3><AlertTriangle size={18}/>{t('mismatch')}</h3>
        {differences.map(item => <div key={item.field + item.leftType + item.rightType}><strong>{t(item.field)}</strong><div className="compare"><span>{t(item.leftType)} · {item.left}</span><span>{t(item.rightType)} · {item.right}</span></div></div>)}
      </section>}
      {documents.map(doc => <details className="document" key={doc.type}>
        <summary><FileText size={19}/>{t(doc.type)}</summary>
        <div className="stack doc-content">
          <a href={doc.fileUrl} target="_blank" rel="noreferrer" className="secondary">{t('example')}</a>
          <button type="button" className="secondary" disabled={request.pending} onClick={async () => {
            setExtracting(doc.type);
            const result = await request.send<{ data: z.infer<typeof extraction> | null; token: string | null }>('assist/' + id, { task: 'extract', type: doc.type }, true);
            if (result?.data) {
              const extracted = result.data;
              updateDoc(doc.type, old => ({ ...old, fields: extracted.fields, confidence: extracted.confidence, token: result.token }));
            }
            setExtracting(null);
          }}><Sparkles size={18}/>{t(extracting === doc.type ? 'loading' : 'extract')}</button>
          <div className="form-grid">
            {fields.map(field => <div key={field}>
              <TextField label={field} type={field === 'dob' ? 'date' : field === 'income' ? 'number' : 'text'}
                min={field === 'income' ? 0 : undefined} max={field === 'income' ? 10000000 : undefined}
                pattern={field === 'bankLast4' ? '[0-9]{4}' : undefined} maxLength={field === 'bankLast4' ? 4 : field === 'name' ? 120 : 250}
                value={doc.fields[field] ?? ''} onChange={event => {
                  const value = event.target.value;
                  updateDoc(doc.type, old => ({ ...old, fields: { ...old.fields, [field]: field === 'income' ? numeric(value) : value || null } }));
                }}/>
              <Confidence value={doc.confidence[field]}/>
            </div>)}
          </div>
        </div>
      </details>)}
    </section>
    <Feedback {...request}/><ConfirmButton pending={request.pending}/>
  </form>;
}
