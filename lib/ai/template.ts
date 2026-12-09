import type { RuleResult } from '../eligibility';
export const ruleHindi: Record<string, string> = {
  age: 'आयु', residency: 'दिल्ली में निवास', income: 'वार्षिक आय', otherPension: 'अन्य पेंशन',
  bankLinked: 'आधार से जुड़ा बैंक खाता', bankSingle: 'एकल बैंक खाता', bankDelhi: 'दिल्ली में बैंक खाता',
  death: 'मृत्यु प्रमाण', gender: 'लिंग',
};
export function template(results: RuleResult[]) {
  const fail = results.filter(rule => rule.result === 'FAIL').map(rule => ruleHindi[rule.key]);
  const review = results.filter(rule => rule.result === 'NEEDS_REVIEW').map(rule => ruleHindi[rule.key]);
  return { sentences: [
    fail.length ? 'इन शर्तों के प्रमाण नियमों से मेल नहीं खाते: ' + fail.join(', ') + '।' :
      review.length ? 'उपलब्ध जानकारी में कोई शर्त असफल नहीं मिली।' : 'उपलब्ध जानकारी के आधार पर सभी शर्तें पूरी हैं।',
    review.length ? 'इनकी जानकारी जाँचें: ' + review.join(', ') + '।' : 'अधिकारी प्रमाण देखकर अपना निर्णय दर्ज करें।',
  ] };
}
