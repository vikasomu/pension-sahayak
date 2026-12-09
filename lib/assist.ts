import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';
import type { z } from 'zod';
import { runAI } from './ai';
import { mockFor } from './ai/mock';
import { createReceipt } from './ai/receipt';
import { ruleHindi, template } from './ai/template';
import { active, caseEligibility, type Case } from './data';
import { receiptBind, WorkflowError } from './workflow';
import { aiInput, docFields, draft, explanation, extraction, report } from './validation';

const allowedSteps = { extract: 'INTAKE', report: 'FIELD_VISIT', explain: 'ELIGIBILITY', draft: 'DECISION' } as const;
const corrections: Record<string, string> = {
  AADHAAR: 'आधार', AGE: 'आयु प्रमाण', INCOME: 'आय प्रमाण', BANK: 'बैंक पासबुक', DEATH: 'मृत्यु प्रमाण',
  applicantName: 'नाम', dob: 'जन्म तिथि', address: 'पता', income: 'आय', residency: 'निवास',
  otherPension: 'अन्य पेंशन', gender: 'लिंग', bankLinked: 'आधार से जुड़ा खाता', bankSingle: 'एकल खाता', bankDelhi: 'दिल्ली का खाता',
};
export async function assist(application: Case, userId: string, input: z.infer<typeof aiInput>, permit: boolean) {
  if (!active(application) || application.currentStep !== allowedSteps[input.task]) throw new WorkflowError(409, 'stale');
  const bind = receiptBind(userId, application, input.task === 'extract' ? input.type : '');
  if (input.task === 'extract') {
    const doc = application.documents.find(item => item.type === input.type);
    if (!doc || !/^\/samples\/PS-\d{3}-[A-Z]+\.svg$/.test(doc.fileUrl)) throw new WorkflowError(404, 'missing');
    const fields = docFields.parse(doc.extractedJson);
    const mock = mockFor(fields, application.refNo === 'PS-001' && input.type === 'INCOME');
    const result = await runAI({ task: 'extractDocument', schema: extraction, mock, permit,
      call: async (provider, signal) => {
        const image = provider === mock || !process.env.GEMINI_API_KEY ? '' : (await sharp(await readFile(join(process.cwd(), 'public', doc.fileUrl))).resize({ width: 760 }).png().toBuffer()).toString('base64');
        return provider.extractDocument(image, input.type, signal);
      } });
    return { ...result, token: result.data ? createReceipt({ task: 'extract', bind, source: result.source, data: result.data }) : null };
  }
  if (input.task === 'report') {
    const result = await runAI({ task: 'structureFieldReport', schema: report, mock: mockFor(), permit,
      call: (provider, signal) => provider.structureFieldReport(input.rawNote, input.checklist, signal) });
    return { ...result, token: result.data ? createReceipt({ task: 'report', bind, source: result.source, data: result.data }) : null };
  }
  if (input.task === 'draft') {
    const result = await runAI({ task: 'draftDecisionMessage', schema: draft, mock: mockFor(), permit,
      call: (provider, signal) => provider.draftDecisionMessage({ ...input, returnItems: input.returnItems.map(item => corrections[item]) }, signal) });
    return { ...result, token: result.data ? createReceipt({ task: 'draft', bind, source: result.source, data: result.data }) : null };
  }
  const { results } = caseEligibility(application);
  // Rule outcomes are always rendered by code. The model can supply only a neutral review prompt
  // chosen from equivalent approved sentences, so it cannot contradict a displayed outcome.
  const reviewSentences = ['कृपया ऊपर दिए गए नियमों और प्रमाणों की जाँच करें।', 'अधिकारी उपलब्ध प्रमाण देखकर अगला कदम तय करें।'];
  const result = await runAI({
    task: 'explainEligibility', schema: explanation.refine(value => value.sentences.every(sentence => reviewSentences.includes(sentence))),
    permit, call: (provider, signal) => provider.explainEligibility(results.map(rule => ({ ...rule, key: ruleHindi[rule.key] })), signal),
  });
  const deterministic = template(results);
  const data = result.data ? { sentences: [...deterministic.sentences.slice(0, 1), ...result.data.sentences] } : deterministic;
  return { ...result, data, token: createReceipt({ task: 'explain', bind, source: result.source, data }) };
}
