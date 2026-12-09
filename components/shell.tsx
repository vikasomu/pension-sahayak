'use client';

import { useTranslations } from 'next-intl';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { ChartNoAxesCombined, ClipboardList, History, House, Languages, Landmark, ShieldCheck, UserRound } from 'lucide-react';
import { createContext, useContext, useState } from 'react';

const AIContext = createContext<(enabled: boolean) => void>(() => {});
export const useAIStatus = () => useContext(AIContext);
const links = [
  { href: '/', label: 'home', icon: House }, { href: '/applications', label: 'applications', icon: ClipboardList },
  { href: '/history', label: 'history', icon: History }, { href: '/profile', label: 'profile', icon: UserRound },
] as const;
export function Shell({ children, locale, signedIn, initialAI }: {
  children: React.ReactNode; locale: 'hi' | 'en'; signedIn: boolean; initialAI: boolean;
}) {
  const t = useTranslations();
  const pathname = usePathname();
  const router = useRouter();
  const [ai, setAI] = useState(initialAI);
  return <AIContext.Provider value={setAI}>
    <header className="site-header"><div className="container header-inner">
      <Link className="brand" href={signedIn ? '/' : '/login'}><span className="brand-icon"><Landmark size={23}/></span>{t('brand')}</Link>
      <div className="header-actions">
        {signedIn && <Link className="insights-link" href="/insights" aria-label={t('insights')}><ChartNoAxesCombined size={19}/><span>{t('insights')}</span></Link>}
        <button type="button" className="language" onClick={() => {
          document.cookie = 'pension_locale=' + (locale === 'hi' ? 'en' : 'hi') + '; Path=/; SameSite=Lax; Max-Age=31536000';
          router.refresh();
        }}><Languages size={18}/>{t('language')}</button>
      </div>
    </div></header>
    <div className="notice"><div className="container notice-inner"><span><ShieldCheck size={17}/>{t('demo')}</span><span className="ai-mark">{ai ? t('aiOn') : t('aiOff')}</span></div></div>
    <main className="container main-content">{children}</main>
    {signedIn && <nav className="bottom-nav" aria-label={t('applications')}><div className="container nav-inner">{links.map(({ href, label, icon: Icon }) => {
      const current = href === '/' ? pathname === '/' : pathname.startsWith(href);
      return <Link key={href} href={href} aria-current={current ? 'page' : undefined}><Icon size={21}/>{t(label)}</Link>;
    })}</div></nav>}
  </AIContext.Provider>;
}
