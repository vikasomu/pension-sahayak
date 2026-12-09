import type { Metadata, Viewport } from 'next';
import { Noto_Sans_Devanagari } from 'next/font/google';
import { NextIntlClientProvider } from 'next-intl';
import { Shell } from '@/components/shell';
import { getLocale, messages } from '@/lib/i18n';
import { pageUser } from '@/lib/page-user';
import './globals.css';
import { RegisterWorker } from '@/components/register-worker';

const noto = Noto_Sans_Devanagari({ subsets: ['devanagari', 'latin'], display: 'swap', variable: '--font-noto' });
export const metadata: Metadata = { title: 'पेंशन सहायक', applicationName: 'Pension Sahayak', manifest: '/manifest.json', icons: { icon: '/icon-192.png', apple: '/icon-192.png' } };
export const viewport: Viewport = { themeColor: '#123d3b' };
export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [locale, user] = await Promise.all([getLocale(), pageUser()]);
  return <html lang={locale} className={noto.variable}><body>
    <NextIntlClientProvider locale={locale} messages={messages[locale]} timeZone="Asia/Kolkata">
      <Shell locale={locale} signedIn={Boolean(user)} initialAI={process.env.AI_PROVIDER === 'gemini' && Boolean(process.env.GEMINI_API_KEY)}>{children}</Shell>
    </NextIntlClientProvider>
    <RegisterWorker/>
  </body></html>;
}
