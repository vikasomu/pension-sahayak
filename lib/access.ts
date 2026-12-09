export type WardUser = { role: 'ADMIN' | 'OFFICER'; ward: string | null };
export function canAccess(user: WardUser, ward: string) {
  return user.role === 'ADMIN' || user.ward === ward;
}
export function wardScope(user: WardUser) {
  return user.role === 'ADMIN' ? {} : { ward: user.ward ?? '__none__' };
}
