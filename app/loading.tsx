import { getLocale, messages } from '@/lib/i18n';
export default async function Loading() {
  return <p role="status">{messages[await getLocale()].loading}</p>;
}
