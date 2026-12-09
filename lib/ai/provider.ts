import type { z } from 'zod';
import type { RuleResult } from '../eligibility';
import type { checklist, docFields } from '../validation';
import type { decisions, docTypes } from '../domain';

export type DocType = typeof docTypes[number];
export type DocFields = z.infer<typeof docFields>;
export type Checklist = z.infer<typeof checklist>;
export type DraftContext = { decision: typeof decisions[number]; reason: string; returnItems: string[] };
export interface AIProvider {
  extractDocument(imageBase64: string, docType: DocType, signal: AbortSignal): Promise<unknown>;
  structureFieldReport(rawNote: string, checks: Checklist, signal: AbortSignal): Promise<unknown>;
  explainEligibility(ruleResults: RuleResult[], signal: AbortSignal): Promise<unknown>;
  draftDecisionMessage(context: DraftContext, signal: AbortSignal): Promise<unknown>;
}
