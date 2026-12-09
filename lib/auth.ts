import { cookies } from 'next/headers';
import { SignJWT, jwtVerify } from 'jose';
import { db } from './db';

const cookie = 'pension_session';
const options = () => ({
  httpOnly: true, secure: process.env.NODE_ENV === 'production' && !process.env.APP_BASE_URL?.startsWith('http://localhost:'),
  sameSite: 'strict' as const, path: '/',
});
function key() {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error('SESSION_SECRET must contain at least 32 characters');
  return new TextEncoder().encode(secret);
}
export async function startSession(id: string) {
  const token = await new SignJWT({}).setProtectedHeader({ alg: 'HS256' }).setSubject(id)
    .setIssuer('pension-sahayak').setAudience('pension-web').setIssuedAt().setExpirationTime('8h').sign(key());
  (await cookies()).set(cookie, token, { ...options(), maxAge: 28800 });
}
export async function endSession() { (await cookies()).set(cookie, '', { ...options(), maxAge: 0 }); }
export async function sessionUser() {
  const value = (await cookies()).get(cookie)?.value;
  if (!value) return null;
  let id: string | undefined;
  try {
    const { payload } = await jwtVerify(value, key(), { algorithms: ['HS256'], issuer: 'pension-sahayak', audience: 'pension-web' });
    id = payload.sub;
  } catch { return null; }
  return id ? db.user.findUnique({ where: { id }, select: { id: true, role: true, ward: true, name: true, username: true } }) : null;
}
