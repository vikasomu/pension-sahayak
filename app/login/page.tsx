import { redirect } from 'next/navigation';
import { Login } from '@/components/login';
import { pageUser } from '@/lib/page-user';
export default async function LoginPage() {
  if (await pageUser()) redirect('/');
  return <Login/>;
}
