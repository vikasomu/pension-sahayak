import { describe, expect, it } from 'vitest';
import { canAccess, wardScope } from '../lib/access';
import { day } from '../lib/domain';
import { evaluate, type EligibilityInput } from '../lib/eligibility';
import { mismatches, normalizeDate, similarName } from '../lib/mismatch';
import { priority } from '../lib/priority';

const asOf = new Date('2026-12-09T00:00:00Z');
const ageCase: EligibilityInput = { pensionType: 'OLD_AGE', dob: new Date('1966-12-09'), gender: 'F',
  delhiResidencyYears: 5, income: 99999, otherPension: false, bankLinked: true, bankSingle: true,
  bankDelhi: true, deathCertificate: true };
describe('eligibility', () => {
  it('passes at age 60, residency 5 years, and income 99,999', () => {
    expect(evaluate(ageCase, asOf).overall).toBe('ELIGIBLE');
  });
  it.each([
    ['age', { dob: new Date('1966-12-10') }], ['residency', { delhiResidencyYears: 4 }],
    ['income', { income: 100000 }], ['otherPension', { otherPension: true }], ['bankLinked', { bankLinked: false }],
  ] as const)('rejects old-age input on %s', (key, patch) => {
    const result = evaluate({ ...ageCase, ...patch }, asOf);
    expect(result.overall).toBe('NOT_ELIGIBLE');
    expect(result.results.find(rule => rule.key === key)?.result).toBe('FAIL');
  });
  const widow: EligibilityInput = { ...ageCase, pensionType: 'WIDOW', dob: new Date('2008-12-09') };
  it('accepts an 18-year-old widow and has no upper age threshold', () => {
    expect(evaluate(widow, asOf).overall).toBe('ELIGIBLE');
    expect(evaluate({ ...widow, dob: new Date('1928-12-09') }, asOf).overall).toBe('ELIGIBLE');
  });
  it.each([
    ['age', { dob: new Date('2008-12-10') }], ['residency', { delhiResidencyYears: 4 }],
    ['income', { income: 100000 }], ['otherPension', { otherPension: true }], ['bankLinked', { bankLinked: false }],
    ['bankSingle', { bankSingle: false }], ['bankDelhi', { bankDelhi: false }],
    ['death', { deathCertificate: false }], ['gender', { gender: 'M' }],
  ] as const)('checks widow rule %s', (key, patch) => {
    expect(evaluate({ ...widow, ...patch }, asOf).results.find(rule => rule.key === key)?.result).toBe('FAIL');
  });
  it.each(['dob','delhiResidencyYears','income','otherPension','bankLinked','bankSingle','bankDelhi','deathCertificate','gender'] as const)
    ('requests review when %s is missing', key => {
      expect(evaluate({ ...widow, [key]: null }, asOf).overall).toBe('NEEDS_REVIEW');
    });
});
describe('mismatch detection', () => {
  it.each([['श्रीमती कमला वर्मा', 'Mrs Kamla Verma'], ['SHRI   GOPAL SHARMA', 'Gopal Sharma'], ['Savita Mehra', 'Savitha Mehra']])
    ('treats %s and %s as comparable names', (a, b) => expect(similarName(a, b)).toBe(true));
  it('reports both source values for unrelated names and dates', () => {
    const result = mismatches([
      { type: 'AGE', fields: { name: 'कमला वर्मा', dob: '09/12/1966' } },
      { type: 'BANK', fields: { name: 'रेखा सैनी', dob: '1966-12-10' } },
    ]);
    expect(result.map(({ field }) => field)).toEqual(['name','dob']);
    expect(result[0]).toMatchObject({ left: 'कमला वर्मा', right: 'रेखा सैनी' });
    expect(normalizeDate('०९/१२/१९६६')).toBe('1966-12-09');
    expect(normalizeDate('1966-02-30')).toBeNull();
  });
});
describe('priority', () => {
  const due = new Date(+asOf + 2 * day);
  it('weights pending days, risk, documents and resubmission independently', () => {
    expect(priority(new Date(+asOf - 19 * day), due, 1, true, asOf)).toMatchObject({ score: 35, tone: 'urgent', days: 2 });
    expect(priority(new Date(+asOf - 19 * day), due, 0, false, asOf)).toMatchObject({ score: 25, tone: 'risk' });
  });
  it('distinguishes overdue from the due instant', () => {
    expect(priority(new Date(+asOf - 21 * day), asOf, 0, false, asOf).overdue).toBe(false);
    expect(priority(new Date(+asOf - 21 * day), new Date(+asOf - 1), 0, false, asOf)).toMatchObject({ score: 33, tone: 'urgent', days: 1 });
  });
});
describe('ward authorization', () => {
  it('scopes officers and grants the admin cross-ward access', () => {
    expect(canAccess({ role: 'OFFICER', ward: 'A' }, 'A')).toBe(true);
    expect(canAccess({ role: 'OFFICER', ward: 'A' }, 'B')).toBe(false);
    expect(wardScope({ role: 'OFFICER', ward: 'A' })).toEqual({ ward: 'A' });
    expect(canAccess({ role: 'ADMIN', ward: null }, 'B')).toBe(true);
    expect(wardScope({ role: 'ADMIN', ward: null })).toEqual({});
  });
});
