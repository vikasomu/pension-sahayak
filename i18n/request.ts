import { getRequestConfig } from 'next-intl/server';
import { getLocale, messages } from '../lib/i18n';
export default getRequestConfig(async () => {
  const locale = await getLocale();
  return { locale, messages: messages[locale], timeZone: 'Asia/Kolkata' };
});
