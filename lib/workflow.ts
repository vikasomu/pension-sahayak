import { Prisma } from '@prisma/client';
import sharp from 'sharp';
import type { z } from 'zod';
import { db } from './db';
import { active, caseEligibility, type Case } from './data';
import { steps } from './domain';
import { suggestedDecision } from './eligibility';
import { readReceipt } from './ai/receipt';
import { template } from './ai/template';
import type { workflowInput } from './validation';

export class WorkflowError extends Error {
  constructor(public readonly status: number, public readonly code: string) { super(code); }
}
export const receiptBind = (user: string, application: Case, detail = '') => [user, application.id, application.version, detail].join(':');
export async function confirm(application: Case, user: { id: string; role: string }, input: z.infer<typeof workflowInput>) {
  if (input.version !== application.version) throw new WorkflowError(409, 'stale');
  const step = application.currentStep;
  const bind = receiptBind(user.id, application);
  if (input.task === 'resubmit') {
    if (user.role !== 'ADMIN') throw new WorkflowError(403, 'forbidden');
    if (application.status !== 'RETURNED') throw new WorkflowError(409, 'stale');
    await db.$transaction(async tx => {
      await tx.application.update({ where: { id: application.id, version: input.version }, data: {
        status: 'IN_REVIEW', currentStep: 'INTAKE', resubmitted: true, round: { increment: 1 }, version: { increment: 1 },
      } });
      await tx.document.updateMany({ where: { applicationId: application.id }, data: { verified: false } });
      await tx.auditLog.create({ data: { applicationId: application.id, userId: user.id, step: 'INTAKE', action: 'RESUBMITTED' } });
    });
    return;
  }
  const targets = { intake: 'INTAKE', visit: 'FIELD_VISIT', eligibility: 'ELIGIBILITY', decision: 'DECISION' };
  if (!active(application) || targets[input.task] !== step) throw new WorkflowError(409, 'stale');
  if (input.task === 'visit' && input.photoUrl) {
    const compressed = Buffer.from(input.photoUrl.slice('data:image/jpeg;base64,'.length), 'base64');
    const image = await sharp(compressed, { limitInputPixels: 640000 }).metadata().catch(() => null);
    if (!image || image.format !== 'jpeg' || image.width > 800 || image.height > 800) throw new WorkflowError(400, 'tooLarge');
  }
  const applicationId = application.id;
  await db.$transaction(async tx => {
    const update = (data: Prisma.ApplicationUpdateInput) => tx.application.update({
      where: { id: applicationId, version: input.version }, data: { ...data, version: { increment: 1 } },
    });
    const advance = (data: Prisma.ApplicationUpdateInput = {}) => update({
      status: 'IN_REVIEW', currentStep: steps[steps.indexOf(step) + 1], ...data,
    });
    let workerChoiceJson: Prisma.InputJsonValue;
    let aiSuggestionJson: Prisma.InputJsonValue | undefined;
    if (input.task === 'intake') {
      const { documents, dob, applicantName, address, gender, delhiResidencyYears, income, otherPension, bankLinked, bankSingle, bankDelhi } = input;
      const profile = { applicantName, address, gender, delhiResidencyYears, income, otherPension, bankLinked, bankSingle, bankDelhi };
      if (documents.length !== application.documents.length || new Set(documents.map(doc => doc.type)).size !== documents.length ||
        documents.some(doc => !application.documents.some(saved => saved.type === doc.type))) throw new WorkflowError(400, 'invalid');
      await advance({ ...profile, dob: dob ? new Date(dob) : null });
      const suggestions: Prisma.InputJsonValue[] = [];
      const savedFields: Prisma.InputJsonValue[] = [];
      for (const doc of documents) {
        const receipt = readReceipt(doc.token, receiptBind(user.id, application, doc.type), 'extract');
        const changed = receipt ? JSON.stringify(receipt.data.fields) !== JSON.stringify(doc.fields) : false;
        if (receipt) suggestions.push({ type: doc.type, ...receipt.data, source: receipt.source });
        savedFields.push({ type: doc.type, fields: doc.fields, edited: changed });
        await tx.document.update({ where: { applicationId_type: { applicationId, type: doc.type } }, data: {
          extractedJson: doc.fields, confidenceJson: receipt?.data.confidence ?? {}, verified: true, aiUsed: Boolean(receipt),
        } });
      }
      aiSuggestionJson = suggestions.length ? suggestions : undefined;
      workerChoiceJson = { ...profile, dob, documents: savedFields };
    } else if (input.task === 'visit') {
      await advance();
      const receipt = readReceipt(input.token, bind, 'report');
      const now = new Date();
      const requested = +new Date(input.startedAt);
      const startedAt = new Date(Math.min(+now, Math.max(+application.submittedAt, +now - 8 * 3600000, requested)));
      const data = { checklistJson: input.checklist, photoUrl: input.photoUrl, rawNote: input.rawNote,
        aiReportJson: receipt?.data ?? Prisma.DbNull, finalReportJson: input.finalReport, startedAt, visitedAt: now };
      await tx.fieldVisit.upsert({ where: { applicationId }, create: { applicationId, ...data }, update: data });
      aiSuggestionJson = receipt?.data;
      workerChoiceJson = { report: input.finalReport, checklist: input.checklist, photo: Boolean(input.photoUrl),
        edited: receipt ? JSON.stringify(receipt.data) !== JSON.stringify(input.finalReport) : null };
    } else if (input.task === 'eligibility') {
      await advance();
      const computed = caseEligibility(application);
      const receipt = readReceipt(input.token, bind, 'explain');
      const data = { resultsJson: computed.results, overall: computed.overall,
        aiExplanation: (receipt?.data ?? template(computed.results)).sentences.join(' '),
        explanationSource: receipt?.source === 'gemini' ? 'AI' as const : 'TEMPLATE' as const };
      await tx.eligibilityResult.upsert({ where: { applicationId }, create: { applicationId, ...data }, update: data });
      aiSuggestionJson = receipt?.source === 'gemini' ? receipt.data : undefined;
      workerChoiceJson = computed;
    } else {
      const suggested = suggestedDecision(caseEligibility(application).overall);
      if ((input.decision !== 'APPROVE' || input.decision !== suggested) && !input.reason) throw new WorkflowError(400, 'reasonRequired');
      if (input.decision === 'RETURN' && !input.returnItems.length) throw new WorkflowError(400, 'correctionsRequired');
      const receipt = readReceipt(input.token, bind, 'draft');
      const returnItems = input.decision === 'RETURN' ? Array.from(new Set(input.returnItems)) : [];
      const status = { APPROVE: 'APPROVED', REJECT: 'REJECTED', RETURN: 'RETURNED' } as const;
      await update({ status: status[input.decision], returnReason: input.decision === 'RETURN' ? input.reason : null });
      const aiAccepted = suggested === input.decision;
      const messageEdited = receipt ? input.finalMessage !== receipt.data.message : null;
      await tx.decision.create({ data: { applicationId, round: application.round, decision: input.decision,
        reason: input.reason, returnItemsJson: returnItems, aiDraftMessage: receipt?.data.message,
        finalMessage: input.finalMessage, aiSuggestedDecision: suggested, aiAccepted, messageEdited } });
      aiSuggestionJson = { decision: suggested, draft: receipt?.data.message ?? null, source: receipt?.source ?? 'none' };
      workerChoiceJson = { decision: input.decision, reason: input.reason, returnItems, finalMessage: input.finalMessage, aiAccepted, messageEdited };
    }
    await tx.auditLog.create({ data: { applicationId, userId: user.id, step, action: input.task === 'decision' ? 'DECIDED' : 'CONFIRMED', aiSuggestionJson, workerChoiceJson } });
  });
}
