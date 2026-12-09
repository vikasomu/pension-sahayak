import { day } from './domain';

// One point per elapsed day, 12 for overdue or 6 for the final five days,
// four per missing document, and six for a resubmitted application.
export function priority(submittedAt: Date, dueAt: Date, missing: number, resubmitted: boolean, now: Date) {
  const pending = Math.max(0, Math.floor((+now - +submittedAt) / day));
  const remaining = +dueAt - +now;
  const overdue = remaining < 0;
  const risk = remaining <= 5 * day;
  const days = Math.ceil(Math.abs(remaining) / day);
  return { score: pending + (overdue ? 12 : risk ? 6 : 0) + missing * 4 + (resubmitted ? 6 : 0),
    pending, days, overdue, tone: (overdue || missing > 0 ? 'urgent' : risk ? 'risk' : 'ok') as 'urgent' | 'risk' | 'ok' };
}
