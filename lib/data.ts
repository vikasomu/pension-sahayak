import { db } from './db';
import { wardScope, type WardUser } from './access';
import { evaluate } from './eligibility';
import { isPending } from './domain';

export function applicationFor(user: WardUser, id: string) {
  return db.application.findFirst({
    where: { id, ...wardScope(user) },
    include: { documents: { orderBy: { type: 'asc' } }, fieldVisit: true, eligibility: true, decisions: { orderBy: { decidedAt: 'desc' } }, audits: { orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], include: { user: { select: { name: true } } } } },
  });
}
export type Case = NonNullable<Awaited<ReturnType<typeof applicationFor>>>;
export const active = (application: Case) => isPending(application.status);
export const caseEligibility = (application: Case) => evaluate({
  ...application, deathCertificate: application.documents.some(doc => doc.type === 'DEATH' && doc.verified),
}, application.submittedAt);
