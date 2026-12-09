import { z } from 'zod';
import { checks, correctionItems, decisions, docTypes } from './domain';

const text = (max: number) => z.string().trim().max(max).refine(value => !/(?:[\d०-९][\s-]*){12,}/u.test(value));
const date = z.iso.date().nullable();
export const loginSchema = z.object({ username: z.string().trim().toLowerCase().regex(/^[a-z0-9]{1,24}$/), password: z.string().min(1).max(72) }).strict();
export const docFields = z.object({ name: text(120).nullable(), dob: date, address: text(250).nullable(), bankLast4: z.string().regex(/^\d{4}$/).nullable(), income: z.number().int().min(0).max(10_000_000).nullable() }).strict();
export const confidence = z.object({ name: z.number(), dob: z.number(), address: z.number(), bankLast4: z.number(), income: z.number() }).strict()
  .refine(value => Object.values(value).every(n => n >= 0 && n <= 1));
export const extraction = z.object({ fields: docFields, confidence }).strict();
export const checklist = z.record(z.enum(checks), z.enum(['YES', 'NO', 'UNSURE']));
export const report = z.object({ summary: text(600), observations: text(800), concerns: text(600), recommendation: text(600) }).strict();
export const explanation = z.object({ sentences: z.array(text(260)).min(2).max(4) }).strict();
export const draft = z.object({ message: text(900) }).strict();
const token = z.string().max(8000).nullable();
const version = z.number().int().nonnegative();
const jpeg = z.string().max(380000).regex(/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/).nullable();
export const intake = z.object({
  task: z.literal('intake'), version, applicantName: text(120).refine(Boolean), address: text(250).refine(Boolean),
  dob: date, gender: z.enum(['F', 'M', 'X']).nullable(), delhiResidencyYears: z.number().int().min(0).max(125).nullable(),
  income: docFields.shape.income, otherPension: z.boolean().nullable(), bankLinked: z.boolean().nullable(),
  bankSingle: z.boolean().nullable(), bankDelhi: z.boolean().nullable(),
  documents: z.array(z.object({ type: z.enum(docTypes), fields: docFields, token }).strict()).max(5),
}).strict();
export const visit = z.object({
  task: z.literal('visit'), version, checklist, photoUrl: jpeg, rawNote: text(3000), finalReport: report,
  startedAt: z.iso.datetime(), token,
}).strict();
export const eligibilityConfirm = z.object({ task: z.literal('eligibility'), version, token }).strict();
export const decision = z.object({
  task: z.literal('decision'), version, confirmed: z.literal(true), decision: z.enum(decisions),
  reason: text(1200), returnItems: z.array(z.enum(correctionItems)).max(correctionItems.length),
  finalMessage: text(900).refine(Boolean), token,
}).strict();
export const workflowInput = z.discriminatedUnion('task', [intake, visit, eligibilityConfirm, decision, z.object({ task: z.literal('resubmit'), version }).strict()]);
export const aiInput = z.discriminatedUnion('task', [
  z.object({ task: z.literal('extract'), type: z.enum(docTypes) }).strict(),
  z.object({ task: z.literal('report'), rawNote: text(3000).refine(Boolean), checklist }).strict(),
  z.object({ task: z.literal('explain') }).strict(),
  z.object({ task: z.literal('draft'), decision: z.enum(decisions), reason: text(1200), returnItems: z.array(z.enum(correctionItems)).max(correctionItems.length) }).strict(),
]);
