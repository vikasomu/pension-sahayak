'use client';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { AlertTriangle, CheckCircle2, CircleHelp, Sparkles } from 'lucide-react';
import type { Overall, RuleResult } from '@/lib/eligibility';
import { suggestedDecision } from '@/lib/eligibility';
import { correctionItems, decisions } from '@/lib/domain';
import { Choice, ConfirmButton, Feedback, TextArea } from './form-fields';
import { useRequest } from './request';

export function RulesView({ overall, results }: { overall: Overall; results: RuleResult[] }) {
  const t = useTranslations();
  const value = (data: RuleResult['observed']) => data === null ? t('unknown') :
    typeof data === 'boolean' ? t(data ? 'YES' : 'NO') : data === 'F' || data === 'M' || data === 'X' ? t(data) : String(data);
  return <div className="panel stack">
    <h2>{t('ELIGIBILITY')}</h2><p className="muted">{t('eligibilityIntro')}</p>
    <strong className={'pill ' + (overall === 'ELIGIBLE' ? 'ok' : overall === 'NOT_ELIGIBLE' ? 'urgent' : 'risk')}>{t(overall)}</strong>
    <div className="rules">{results.map(rule => <article className="rule" key={rule.key}>
      <strong>{t(rule.key)}</strong><span className={'pill ' + (rule.result === 'PASS' ? 'ok' : rule.result === 'FAIL' ? 'urgent' : 'risk')}>
      {rule.result === 'PASS' ? <CheckCircle2 size={16}/> : <AlertTriangle size={16}/>}
      {t(rule.result)}</span>
      <small>{t('observed')} · {value(rule.observed)}</small><small>{t('required')} · {rule.key === 'income' && '< '}{value(rule.required)}</small>
    </article>)}</div>
  </div>;
}
type Props = { id: string; version: number; onSaved: () => void };
export function EligibilityForm({ id, version, results, overall, onSaved }: Props & { results: RuleResult[]; overall: Overall }) {
  const t = useTranslations();
  const request = useRequest();
  const [sentences, setSentences] = useState<string[]>([]);
  const [token, setToken] = useState<string | null>(null);
  return <form className="stack" onSubmit={async event => {
    event.preventDefault();
    if (await request.send('change/' + id, { task: 'eligibility', version, token })) onSaved();
  }}>
    <RulesView results={results} overall={overall}/>
    <button type="button" className="secondary" disabled={request.pending} onClick={async () => {
      const answer = await request.send<{ data: { sentences: string[] } | null; token: string | null }>('assist/' + id, { task: 'explain' }, true);
      if (answer?.data) { setSentences(answer.data.sentences); setToken(answer.token); }
    }}><CircleHelp size={18}/>{t(request.pending ? 'loading' : 'explain')}</button>
    {sentences.length > 0 && <p className="panel" role="status" lang="hi">{sentences.join(' ')}</p>}
    <Feedback {...request}/><ConfirmButton pending={request.pending}/>
  </form>;
}
export function DecisionForm({ id, version, overall, onSaved }: Props & { overall: Overall }) {
  const t = useTranslations();
  const request = useRequest();
  const suggested = suggestedDecision(overall);
  const [decision, setDecision] = useState<typeof decisions[number]>(suggested);
  const [reason, setReason] = useState('');
  const [returnItems, setItems] = useState<(typeof correctionItems[number])[]>([]);
  const [message, setMessage] = useState('');
  const [token, setToken] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const conflict = decision !== suggested;
  const reasonNecessary = decision !== 'APPROVE' || conflict;
  return <form className="stack" onSubmit={event => {
    event.preventDefault();
    if (reasonNecessary && !reason.trim()) { setLocalError('reasonRequired'); return; }
    if (decision === 'RETURN' && !returnItems.length) { setLocalError('correctionsRequired'); return; }
    setLocalError(null);
    const dialog = event.currentTarget.querySelector('dialog');
    dialog?.showModal();
  }}>
    <div className="panel stack">
      <h2>{t('DECISION')}</h2><p className="muted">{t('decisionIntro')}</p>
      <Choice label="yourChoice" options={decisions} value={decision} change={value => setDecision(value as typeof decision)}/>
      {conflict && <p className="warn"><AlertTriangle size={18}/>{t('conflict')}</p>}
      <TextArea label="reason" value={reason} change={setReason} required={reasonNecessary}/>
      {decision === 'RETURN' && <fieldset className="corrections"><legend>{t('correction')}</legend>
        {correctionItems.map(item => <label key={item}><input type="checkbox" checked={returnItems.includes(item)} onChange={event => {
          setItems(before => event.target.checked ? [...before, item] : before.filter(value => value !== item));
        }}/>{t(item)}</label>)}
      </fieldset>}
      <button type="button" className="secondary" disabled={request.pending} onClick={async () => {
        const answer = await request.send<{ data: { message: string } | null; token: string | null }>('assist/' + id,
          { task: 'draft', decision, reason, returnItems: decision === 'RETURN' ? returnItems : [] }, true);
        if (answer?.data) { setMessage(answer.data.message); setToken(answer.token); }
      }}><Sparkles size={18}/>{t(request.pending ? 'loading' : 'draft')}</button>
      <TextArea label="finalMessage" value={message} change={setMessage} required/>
      <Feedback error={localError ?? request.error} degraded={request.degraded}/>
    </div>
    <button className="primary" disabled={request.pending}><CheckCircle2 size={19}/>{t('reviewDecision')}</button>
    <dialog aria-labelledby="decision-title" onCancel={event => { if (request.pending) event.preventDefault(); }}>
      <div className="stack"><h2 id="decision-title">{t('reviewDecision')}</h2>
        <div className="compare"><div><small>{t('suggested')}</small><strong>{t(suggested)}</strong></div><div><small>{t('yourChoice')}</small><strong>{t(decision)}</strong></div></div>
        <p>{message}</p><Feedback error={request.error}/>
        <button className="primary" type="button" disabled={request.pending} onClick={async event => {
          const dialog = event.currentTarget.closest('dialog');
          const saved = await request.send('change/' + id, { task: 'decision', version, decision, reason, returnItems: decision === 'RETURN' ? returnItems : [], finalMessage: message, confirmed: true, token });
          if (saved) { dialog?.close(); onSaved(); }
        }}>{t(request.pending ? 'loading' : 'finalConfirm')}</button>
        <button className="secondary" type="button" disabled={request.pending} onClick={event => event.currentTarget.closest('dialog')?.close()}>{t('cancel')}</button>
      </div>
    </dialog>
  </form>;
}
