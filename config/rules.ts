// VERIFIED = checked against Delhi govt portals (myscheme.gov.in, wcd.delhi.gov.in, socialwelfare.delhi.gov.in)
// ASSUMPTION = design choice of this project, not an official rule. Re-check gazette notifications before any real use.
export const RULES = {
  OLD_AGE: {                             // Delhi Old Age Assistance - Dept of Social Welfare
    minAge: 60,                          // VERIFIED
    minDelhiResidencyYears: 5,           // VERIFIED
    maxAnnualFamilyIncomeINR: 100000,    // VERIFIED (strictly less than)
    noOtherPension: true,                // VERIFIED
    bankAccount: 'AADHAAR_LINKED',       // VERIFIED
  },
  WIDOW: {                               // Delhi Pension Scheme to Women in Distress - Women & Child Development Dept
    minAge: 18,                          // VERIFIED (no upper age limit after gazette amendment)
    minDelhiResidencyYears: 5,           // VERIFIED
    maxAnnualIncomeINR: 100000,          // VERIFIED (strictly less than)
    noOtherPension: true,                // VERIFIED
    requireDeathCertificate: true,       // ASSUMPTION (this project scopes to the widow category only)
    bankAccount: 'SINGLE_OPERATED_AADHAAR_LINKED_DELHI', // VERIFIED
  },
  SLA_DAYS: 21,                          // ASSUMPTION
  LOW_CONFIDENCE_THRESHOLD: 0.7,         // ASSUMPTION
} as const;
