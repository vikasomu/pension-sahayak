import { RULES } from '../config/rules';
import type { pensions } from './domain';

type Value = string | number | boolean | null;
export type RuleResult = { key: string; observed: Value; required: Value; result: 'PASS' | 'FAIL' | 'NEEDS_REVIEW' };
export type Overall = 'ELIGIBLE' | 'NOT_ELIGIBLE' | 'NEEDS_REVIEW';
export type EligibilityInput = {
  pensionType: typeof pensions[number]; dob: Date | null; gender: string | null;
  delhiResidencyYears: number | null; income: number | null; otherPension: boolean | null;
  bankLinked: boolean | null; bankSingle: boolean | null; bankDelhi: boolean | null;
  deathCertificate: boolean | null;
};
export function ageAt(dob: Date | null, asOf: Date) {
  if (!dob || !Number.isFinite(+dob) || dob > asOf) return null;
  const beforeBirthday = asOf.getUTCMonth() < dob.getUTCMonth() ||
    (asOf.getUTCMonth() === dob.getUTCMonth() && asOf.getUTCDate() < dob.getUTCDate());
  return asOf.getUTCFullYear() - dob.getUTCFullYear() - Number(beforeBirthday);
}
function rule(key: string, observed: Value, required: Value, pass: boolean): RuleResult {
  return { key, observed, required, result: observed === null ? 'NEEDS_REVIEW' : pass ? 'PASS' : 'FAIL' };
}
export function evaluate(input: EligibilityInput, asOf: Date): { results: RuleResult[]; overall: Overall } {
  const widow = input.pensionType === 'WIDOW';
  const scheme = RULES[input.pensionType];
  const incomeLimit = widow ? RULES.WIDOW.maxAnnualIncomeINR : RULES.OLD_AGE.maxAnnualFamilyIncomeINR;
  const age = ageAt(input.dob, asOf);
  const results = [
    rule('age', age, scheme.minAge, age !== null && age >= scheme.minAge),
    rule('residency', input.delhiResidencyYears, scheme.minDelhiResidencyYears, input.delhiResidencyYears !== null && input.delhiResidencyYears >= scheme.minDelhiResidencyYears),
    rule('income', input.income, incomeLimit, input.income !== null && input.income < incomeLimit),
    rule('otherPension', input.otherPension, !scheme.noOtherPension, input.otherPension === !scheme.noOtherPension),
    rule('bankLinked', input.bankLinked, true, input.bankLinked === true),
  ];
  if (widow) results.push(
    rule('bankSingle', input.bankSingle, true, input.bankSingle === true),
    rule('bankDelhi', input.bankDelhi, true, input.bankDelhi === true),
    rule('death', input.deathCertificate, RULES.WIDOW.requireDeathCertificate, input.deathCertificate === true),
    rule('gender', input.gender, 'F', input.gender === 'F'),
  );
  return { results, overall: results.some(r => r.result === 'FAIL') ? 'NOT_ELIGIBLE' : results.some(r => r.result === 'NEEDS_REVIEW') ? 'NEEDS_REVIEW' : 'ELIGIBLE' };
}
export const suggestedDecision = (overall: Overall) => ({ ELIGIBLE: 'APPROVE', NOT_ELIGIBLE: 'REJECT', NEEDS_REVIEW: 'RETURN' } as const)[overall];
