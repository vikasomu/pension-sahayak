import { createTranslator } from 'next-intl';
import { ChartNoAxesCombined } from 'lucide-react';
import { getLocale, messages } from '@/lib/i18n';
import { requireUser } from '@/lib/page-user';
import { wardScope } from '@/lib/access';
import { day, docTypes, isPending } from '@/lib/domain';
import { db } from '@/lib/db';

const mean = (values: number[]) => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
const fraction = (top: number, bottom: number) => bottom ? top / bottom : null;

export default async function Insights() {
  const [user, locale] = await Promise.all([requireUser(), getLocale()]);
  const t = createTranslator({ locale, messages: messages[locale] });
  const cases = await db.application.findMany({ where: wardScope(user), include: {
    decisions: true, fieldVisit: { select: { startedAt: true, visitedAt: true } },
  } });
  const now = +new Date();
  const final = cases.flatMap(application => application.decisions.map(decision => ({ application, decision })));
  const times = final.map(({ application, decision }) => Math.max(0, (+decision.decidedAt - +application.submittedAt) / day));
  const visits = cases.flatMap(({ fieldVisit }) => fieldVisit ? [(+fieldVisit.visitedAt - +fieldVisit.startedAt) / 60000] : []);
  const returns = final.filter(({ decision }) => decision.decision === 'RETURN' && Array.isArray(decision.returnItemsJson) &&
    decision.returnItemsJson.some(item => docTypes.some(type => type === item)));
  const ai = final.filter(({ decision }) => decision.aiAccepted !== null);
  const accepted = ai.filter(({ decision }) => decision.aiAccepted).length;
  const breaches = cases.filter(application => isPending(application.status) && +application.slaDueAt < now ||
    application.decisions.some(decision => decision.decidedAt > application.slaDueAt)).length;
  const nf = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  const pf = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 });
  const days = (value: number | null) => value === null ? '—' : t('daysValue', { value: nf.format(value) });
  const minutes = (value: number | null) => value === null ? '—' : t('minutesValue', { value: nf.format(value) });
  const percentage = (value: number | null) => value === null ? '—' : pf.format(value);
  const metrics = [
    ['processingTime', days(mean(times))], ['intakeReturns', percentage(fraction(returns.length, final.length))],
    ['breaches', nf.format(breaches)], ['aiAcceptance', percentage(fraction(accepted, ai.length))],
    ['aiOverride', percentage(fraction(ai.length - accepted, ai.length))], ['reportTime', minutes(mean(visits))],
    ['pendingAge', days(mean(cases.filter(a => isPending(a.status)).map(a => Math.max(0, (now - +a.submittedAt) / day))))],
  ] as const;
  return <>
    <section className="page-heading"><span className="section-icon"><ChartNoAxesCombined size={23}/></span>
      <h1>{t('insights')}</h1><p className="muted">{t('insightsIntro')}</p></section>
    <div className="metrics">{metrics.map(([key, value]) => <article className="metric" key={key}><strong>{value}</strong><span>{t(key)}</span></article>)}</div>
    <section className="panel stack"><h2>{t('reportTime')}</h2><div className="compare">
      <div><small>{t('baseline')}</small><strong>{minutes(15)}</strong></div>
      <div><small>{t('withTool')}</small><strong>{minutes(mean(visits))}</strong></div>
    </div><p className="muted">{t('returnMetricNote')}</p></section>
  </>;
}
