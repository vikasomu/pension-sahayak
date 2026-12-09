import Link from 'next/link';
import { Logout } from '@/components/login';
import { getLocale, messages } from '@/lib/i18n';
import { requireUser } from '@/lib/page-user';
export default async function Profile() {
  const [user, locale] = await Promise.all([requireUser(), getLocale()]);
  const m = messages[locale];
  return <section className="panel stack"><h1>{m.profile}</h1><h2>{user.name}</h2>
    <p>{user.username} · {user.role === 'ADMIN' ? m.admin : m.officer} · {user.ward ? m.ward.replace('{ward}', user.ward) : m.allWards}</p>
    <Link className="secondary" href="/insights">{m.insights}</Link><Logout/>
  </section>;
}
