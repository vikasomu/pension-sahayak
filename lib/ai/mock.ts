import type { AIProvider, DocFields } from './provider';
import { template } from './template';
export function mockFor(fields?: DocFields, wrongIncome = false): AIProvider {
  return {
    async extractDocument() {
      const safe = fields ?? { name: null, dob: null, address: null, bankLast4: null, income: null };
      return {
        fields: { ...safe, income: wrongIncome ? 100000 : safe.income },
        confidence: { name: safe.name ? 0.92 : 0, dob: safe.dob ? 0.91 : 0, address: safe.address ? 0.84 : 0, bankLast4: safe.bankLast4 ? 0.96 : 0, income: wrongIncome ? 0.42 : safe.income === null ? 0 : 0.89 },
      };
    },
    async structureFieldReport(rawNote, checks) {
      return {
        summary: rawNote.slice(0, 500), observations: checks.originals === 'YES' ? 'जाँच सूची के अनुसार मूल कागज़ देखे गए।' : 'मूल कागज़ की पुष्टि जाँच सूची में देखें।',
        concerns: 'जिन बिंदुओं पर जानकारी अधूरी है उनकी पुष्टि करें।', recommendation: 'उपलब्ध प्रमाणों के आधार पर नियम जाँचें।',
      };
    },
    async explainEligibility(results) { return template(results); },
    async draftDecisionMessage({ decision, reason, returnItems }) {
      const outcome = { APPROVE: 'आपके आवेदन के लिए मंज़ूरी की सिफारिश दर्ज की गई है।', REJECT: 'आपका आवेदन अस्वीकार किया गया है।', RETURN: 'सुधार के लिए आपका आवेदन लौटाया गया है।' }[decision];
      return { message: [outcome, reason, returnItems.join(', ')].filter(Boolean).join(' ').slice(0, 900) };
    },
  };
}
