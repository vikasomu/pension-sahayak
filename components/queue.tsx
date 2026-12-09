import { createTranslator } from 'next-intl';
import Link from 'next/link';
import { AlertOctagon, CalendarClock, CheckCircle2, CircleAlert, FolderOpen, RotateCcw } from 'lucide-react';
import { db } from '@/lib/db';
import { wardScope } from '@/lib/access';
import { isPending, pensions, requiredDocs, statuses, steps } from '@/lib/domain';
import { priority } from '@/lib/priority';
import { getLocale, messages } from '@/lib/i18n';
import { requireUser } from '@/lib/page-user';

export type QueueFilters = Promise<Record<string, string | string[] | undefined>>;
export async function Queue({ searchParams, mode }: { searchParams: QueueFilters; mode: 'home' | 'applications' | 'history' }) {
  const [user, locale, filters] = await Promise.all([requireUser(), getLocale(), searchParams]);
  const t = createTranslator({ locale, messages: messages[locale] });
  const now = new Date();
  const records = await db.application.findMany({ where: wardScope(user), include: {
    documents: { select: { type: true } }, decisions: { orderBy: { decidedAt: 'desc' }, take: 1, select: { decidedAt: true } },
  } });
  const localDay = (date: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', dateStyle: 'short' }).format(date);
  const cases = records.map(record => {
    const missing = requiredDocs(record.pensionType).filter(type => !record.documents.some(doc => doc.type === type));
    return { ...record, missing, priority: priority(record.submittedAt, record.slaDueAt, missing.length, record.resubmitted, now) };
  });
  const counts = [
    { label: 'pending', count: cases.filter(a => isPending(a.status)).length, icon: FolderOpen },
    { label: 'overdue', count: cases.filter(a => isPending(a.status) && a.priority.overdue).length, icon: CalendarClock },
    { label: 'returned', count: cases.filter(a => a.status === 'RETURNED').length, icon: RotateCcw },
    { label: 'today', count: cases.filter(a => a.decisions.some(d => localDay(d.decidedAt) === localDay(now))).length, icon: CheckCircle2 },
  ] as const;
  const filtered = cases.filter(a =>
    (mode !== 'home' || (filters.status && filters.status !== 'all' ? true : isPending(a.status))) &&
    (mode !== 'history' || a.decisions.length > 0) &&
    (!filters.status || filters.status === 'all' || filters.status === a.status) &&
    (!filters.scheme || filters.scheme === 'all' || filters.scheme === a.pensionType) &&
    (!filters.step || filters.step === 'all' || filters.step === a.currentStep))
    .sort((a, b) => mode === 'history'
      ? +(b.decisions[0]?.decidedAt ?? 0) - +(a.decisions[0]?.decidedAt ?? 0)
      : b.priority.score - a.priority.score || +a.submittedAt - +b.submittedAt || a.refNo.localeCompare(b.refNo));
  const title = mode === 'home' ? 'dashboard' : mode;
  const filterOptions = [{ key: 'status', options: statuses }, { key: 'scheme', options: pensions }, { key: 'step', options: steps }] as const;
  return <>
    <section className="page-heading"><span className="eyebrow"><FolderOpen size={16}/>{user.ward ? t('ward', { ward: user.ward }) : t('allWards')}</span>
      <h1>{t(title)}</h1>{mode === 'home' && <p className="muted">{t('queueIntro')}</p>}
    </section>
    {mode === 'home' && <section className="metrics">{counts.map(({ label, count, icon: Icon }) =>
      <div className="metric" key={label}><Icon size={20}/><strong>{count}</strong><span>{t(label)}</span></div>)}</section>}
    <form className="panel filters" method="get">
      {filterOptions.map(({ key, options }) => <label key={key}>{t(key)}<select name={key} defaultValue={typeof filters[key] === 'string' ? filters[key] : 'all'}>
        <option value="all">{t('all')}</option>{options.map(option => <option key={option} value={option}>{t(option)}</option>)}</select></label>)}
      <button className="secondary" type="submit">{t('filter')}</button>
      <Link className="quiet" href={mode === 'home' ? '/' : '/' + mode}>{t('clear')}</Link>
    </form>
    <div className="queue">{filtered.length ? filtered.map(record => {
      const { tone, overdue, days, pending } = record.priority;
      const Icon = tone === 'urgent' ? AlertOctagon : tone === 'risk' ? CircleAlert : CheckCircle2;
      return <article className="case-card" key={record.id}>
        <div className="case-top"><span className="ref">{record.refNo}</span>
          <span className={'pill ' + tone}><Icon size={15}/>{t(isPending(record.status) ? tone : record.status)}</span></div>
        <h2>{record.applicantName}</h2><p className="muted">{t(record.pensionType)} · {t('ward', { ward: record.ward })}</p>
        <div className="case-data"><strong>{t(record.currentStep)}</strong>
          {isPending(record.status) && <><span>{t('agePending', { days: pending })}</span><span>{t(overdue ? 'late' : 'remaining', { days })}</span></>}
          {record.resubmitted && <span>{t('resubmitted')}</span>}</div>
        {record.missing.length > 0 && <p className="case-missing"><CircleAlert size={16}/>{t('missingDocs')} ({record.missing.length})</p>}
        <Link className={isPending(record.status) ? 'primary' : 'secondary'} href={'/applications/' + record.id}>{t(isPending(record.status) ? 'continue' : 'view')}</Link>
      </article>;
    }) : <p className="panel" role="status">{t('empty')}</p>}</div>
  </>;
}
