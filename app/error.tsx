'use client';
import { useTranslations } from 'next-intl';
export default function ErrorPage({ reset }: { reset: () => void }) {
  const t = useTranslations();
  return <button className="secondary" onClick={reset}>{t('serverError')}</button>;
}
