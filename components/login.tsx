'use client';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { KeyRound, LogIn, UserRound } from 'lucide-react';
import { useRequest } from './request';
export function Login() {
  const t = useTranslations();
  const router = useRouter();
  const { send, error, pending } = useRequest();
  const [username, setName] = useState('');
  const [password, setPassword] = useState('');
  return <section className="panel login-panel">
    <span className="section-icon"><KeyRound size={25}/></span>
    <h1>{t('login')}</h1><p className="muted">{t('loginIntro')}</p>
    <form className="stack" onSubmit={async event => {
      event.preventDefault();
      if (await send('login', { username, password })) { router.replace('/'); router.refresh(); }
    }}>
      <label>{t('username')}<input autoComplete="username" value={username} onChange={event => setName(event.target.value)} required/></label>
      <label>{t('password')}<input type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} required/></label>
      {error && <p className="warn" role="alert">{t(error)}</p>}
      <button className="primary" disabled={pending}><LogIn size={19}/>{t(pending ? 'loading' : 'login')}</button>
    </form>
    <div className="demo-accounts"><h2>{t('credentials')}</h2>
      {['officer1', 'officer2', 'admin'].map((account, index) => <button key={account} type="button" className="secondary account" onClick={() => { setName(account); setPassword('demo123'); }}><UserRound size={17}/><strong>{account}</strong><span>{index < 2 ? t('ward', { ward: 'AB'[index] }) : t('allWards')}</span></button>)}
    </div>
  </section>;
}
export function Logout() {
  const t = useTranslations();
  const router = useRouter();
  const { send, error, pending } = useRequest();
  return <><button className="primary" disabled={pending} onClick={async () => { if (await send('logout', {})) { router.replace('/login'); router.refresh(); } }}>{t(pending ? 'loading' : 'logout')}</button>{error && <p role="alert">{t(error)}</p>}</>;
}
