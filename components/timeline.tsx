import type { Case } from '@/lib/data';
import { messages } from '@/lib/i18n';
import type { Prisma } from '@prisma/client';
import { createTranslator } from 'next-intl';

type Locale = keyof typeof messages;
function show(value: Prisma.JsonValue, translate: (value: string) => string): React.ReactNode {
  if (value === null) return translate('unknown');
  if (typeof value === 'boolean') return translate(value ? 'YES' : 'NO');
  if (typeof value !== 'object') return translate(String(value));
  if (Array.isArray(value)) return <ul>{value.map((entry, index) => <li key={index}>{show(entry, translate)}</li>)}</ul>;
  return <dl>{Object.entries(value).map(([key, entry]) => <div key={key}><dt>{translate(key)}</dt><dd>{show(entry ?? null, translate)}</dd></div>)}</dl>;
}

export function Timeline({ events, locale }: { events: Case['audits']; locale: Locale }) {
  const t = createTranslator({ locale, messages: messages[locale] });
  const local = (key: string) => {
    if (key === 'draft') return messages[locale].draftMessage;
    const label = messages[locale][key as keyof typeof messages[Locale]];
    return typeof label === 'string' && !label.includes('{') ? t(key as keyof typeof messages[Locale]) : key;
  };
  const time = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' });
  return <ol className="timeline">{events.map(event => {
    const choice = event.workerChoiceJson;
    const record = typeof choice === 'object' && choice !== null && !Array.isArray(choice) ? choice : {};
    return <li key={event.id} className="panel">
      <time dateTime={event.createdAt.toISOString()}>{time.format(event.createdAt)}</time>
      <strong>{local(event.action)}</strong><span>{event.user.name} · {t(event.step)}</span>
      {typeof record.aiAccepted === 'boolean' && <small className="pill ok">{t(record.aiAccepted ? 'accepted' : 'overridden')}</small>}
      {(record.messageEdited === true || record.edited === true) && <small className="pill risk">{t('edited')}</small>}
      {event.aiSuggestionJson !== null && <details><summary>{t('suggested')}</summary>{show(event.aiSuggestionJson, local)}</details>}
      {choice !== null && <details><summary>{t('workerRecord')}</summary>{show(choice, local)}</details>}
    </li>;
  })}</ol>;
}
