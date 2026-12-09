'use client';
import { useTranslations } from 'next-intl';
import type { InputHTMLAttributes } from 'react';
import { AlertTriangle, Check } from 'lucide-react';
import { RULES } from '@/config/rules';

export function TextField({ label, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  const t = useTranslations();
  return <label>{t(label)}<input {...props}/></label>;
}
export function TextArea({ label, value, change, required = false }: { label: string; value: string; change: (value: string) => void; required?: boolean }) {
  const t = useTranslations();
  return <label>{t(label)}<textarea rows={3} value={value} onChange={event => change(event.target.value)} required={required}/></label>;
}
export function Choice({ label, value, options, change }: { label: string; value: string; options: readonly string[]; change: (value: string) => void }) {
  const t = useTranslations();
  return <label>{t(label)}<select value={value} onChange={event => change(event.target.value)}>{options.map(option => <option value={option} key={option}>{t(option)}</option>)}</select></label>;
}
export function ConfirmButton({ pending }: { pending: boolean }) {
  const t = useTranslations();
  return <button className="primary" disabled={pending}><Check size={20}/>{t(pending ? 'loading' : 'confirm')}</button>;
}
export function Feedback({ error, degraded }: { error?: string | null; degraded?: boolean }) {
  const t = useTranslations();
  return <>{error && <p className="warn" role="alert">{t(error)}</p>}{degraded && <p className="warn" role="status"><AlertTriangle size={18}/>{t('aiUnavailable')}</p>}</>;
}
export function Confidence({ value }: { value?: number }) {
  const t = useTranslations();
  if (value === undefined) return null;
  const low = value < RULES.LOW_CONFIDENCE_THRESHOLD;
  return <small className={low ? 'confidence low' : 'confidence'}>{low && <AlertTriangle size={16}/>}
    {t('confidence', { percent: Math.round(value * 100) })}{low && ' · ' + t('lowConfidence')}</small>;
}
