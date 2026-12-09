import { getLocale, messages } from '@/lib/i18n';
export default async function NotFound() {
  return <p role="alert">{messages[await getLocale()].missingPage}</p>;
}
