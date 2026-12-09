import { redirect } from 'next/navigation';
import { cache } from 'react';
import { sessionUser } from './auth';
export const pageUser = cache(sessionUser);
export async function requireUser() {
  const user = await pageUser();
  if (!user) redirect('/login');
  return user;
}
