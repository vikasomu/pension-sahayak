import 'dotenv/config';
import { hash } from 'bcryptjs';
import { PrismaClient, type Status, type Step } from '@prisma/client';
import { RULES } from '../config/rules';
import { day, requiredDocs, steps } from '../lib/domain';
import { evaluate } from '../lib/eligibility';

const db = new PrismaClient();
const names = ['कमला वर्मा','शांति बत्रा','देवेंद्र सक्सेना','उमा रावत','मोहन सक्सेना','सविता मेहरा','रघुवीर कपूर','लता चौहान','गोपाल भसीन','रेखा सैनी','जगदीश वर्मा','कुसुम पांडे','विनोद राणा','गीता अरोड़ा','रमेश त्यागी','माया भटनागर','अशोक मल्होत्रा','सरोज यादव','नरेश तोमर','नीलम रावत'];

async function main() {
  const passwordHash = await hash('demo123', 12);
  const users = await Promise.all(['officer1', 'officer2', 'admin'].map((username, index) => db.user.upsert({
    where: { username }, update: {}, create: { username, passwordHash, name: ['आरती शर्मा', 'अमन सिंह', 'डेमो व्यवस्थापक'][index], role: index === 2 ? 'ADMIN' : 'OFFICER', ward: ['A', 'B', null][index] },
  })));
  const now = new Date();
  for (const [index, applicantName] of names.entries()) {
    const refNo = 'PS-' + String(index + 1).padStart(3, '0');
    const officer = users[index % 4 < 2 ? 0 : 1];
    const pensionType = index % 2 ? 'WIDOW' : 'OLD_AGE';
    const currentStep: Step = index < 8 ? 'INTAKE' : index < 11 ? 'FIELD_VISIT' : index < 14 ? 'ELIGIBILITY' : 'DECISION';
    const status: Status = index < 7 ? 'NEW' : index < 17 ? 'IN_REVIEW' : index === 17 ? 'APPROVED' : index === 18 ? 'REJECTED' : 'RETURNED';
    const submittedAt = new Date(+now - [28, 23, 20, 18, 12, 9, 5, 17, 11, 26][index % 10] * day);
    const slaDueAt = new Date(+submittedAt + RULES.SLA_DAYS * day);
    const dob = new Date(Date.UTC((index === 18 ? 1977 : index % 2 ? 1975 : 1955) - index % 5, 3, 10));
    const address = 'डेमो मकान ' + (100 + index) + ', ' + (officer.ward === 'A' ? 'रोहिणी' : 'मयूर विहार') + ', दिल्ली';
    const docs = requiredDocs(pensionType).filter(type => !(index < 8 && ((index === 3 || index === 5) && type === 'DEATH' || index === 6 && type === 'BANK')));
    const appData = {
      applicantName, pensionType, dob, gender: index % 2 || index === 0 ? 'F' : 'M', address, ward: officer.ward!,
      delhiResidencyYears: index === 13 ? null : 8, otherPension: index === 18, income: index === 0 ? 10000 : 34000 + 3400 * index,
      bankLinked: true, bankSingle: true, bankDelhi: true,
    } as const;
    const eligibility = evaluate({ ...appData, deathCertificate: docs.includes('DEATH') }, submittedAt);
    const completed = steps.slice(0, steps.indexOf(currentStep));
    const decided = index >= 17;
    await db.application.upsert({ where: { refNo }, update: {}, create: {
      ...appData, refNo, assignedToId: officer.id, status, currentStep, submittedAt, slaDueAt, resubmitted: index === 7,
      returnReason: status === 'RETURNED' ? 'बैंक का प्रमाण फिर से दें।' : null,
      documents: { create: docs.map(type => ({
        type, fileUrl: '/samples/' + refNo + '-' + type + '.svg', verified: currentStep !== 'INTAKE', confidenceJson: {},
        extractedJson: { name: index === 2 && type === 'BANK' ? 'जयंत सक्सेना' : applicantName, dob: index === 4 && type === 'AGE' ? '1959-03-17' : dob.toISOString().slice(0, 10), address, bankLast4: type === 'BANK' ? String(1234 + index) : null, income: type === 'INCOME' ? appData.income : null },
      })) },
      fieldVisit: completed.includes('FIELD_VISIT') ? { create: { checklistJson: { found: 'YES', alone: 'NO', face: 'YES', originals: 'YES', neighbor: 'UNSURE' }, rawNote: 'आवेदक से घर पर मुलाकात हुई।', finalReportJson: { summary: 'घर पर मुलाकात हुई।', observations: 'मूल कागज़ देखे।', concerns: 'पड़ोसी से बात बाकी है।', recommendation: 'नियम जाँचें।' }, startedAt: new Date(+submittedAt + day), visitedAt: new Date(+submittedAt + day + 300000) } } : undefined,
      eligibility: completed.includes('ELIGIBILITY') ? { create: { resultsJson: eligibility.results, overall: eligibility.overall, explanationSource: 'TEMPLATE' } } : undefined,
      decisions: decided ? { create: { round: 0, decision: index === 17 ? 'APPROVE' : index === 18 ? 'REJECT' : 'RETURN', reason: index === 17 ? '' : index === 18 ? 'अन्य पेंशन दर्ज है।' : 'बैंक का प्रमाण फिर से दें।', returnItemsJson: index === 19 ? ['BANK'] : [], finalMessage: 'आपके डेमो आवेदन की जाँच हुई।', aiSuggestedDecision: 'APPROVE', aiAccepted: index === 17, messageEdited: index !== 17, decidedAt: index === 17 ? now : new Date(+submittedAt + 12 * day) } } : undefined,
      audits: { create: [
        { userId: officer.id, step: 'INTAKE', action: 'SUBMITTED', createdAt: submittedAt },
        ...(index === 7 ? [{ userId: officer.id, step: 'DECISION' as const, action: 'DECIDED', workerChoiceJson: { decision: 'RETURN', returnItems: ['BANK'] }, createdAt: new Date(+submittedAt + day) }, { userId: users[2].id, step: 'INTAKE' as const, action: 'RESUBMITTED', createdAt: new Date(+submittedAt + 2 * day) }] : []),
        ...completed.map((step, position) => ({ userId: officer.id, step, action: 'CONFIRMED', createdAt: new Date(+submittedAt + position * 3600000 + 60000) })),
        ...(decided ? [{ userId: officer.id, step: 'DECISION' as const, action: 'DECIDED', createdAt: index === 17 ? now : new Date(+submittedAt + 12 * day), aiSuggestionJson: { decision: 'APPROVE' }, workerChoiceJson: { decision: index === 17 ? 'APPROVE' : index === 18 ? 'REJECT' : 'RETURN', aiAccepted: index === 17, messageEdited: index !== 17 } }] : []),
      ] },
    } });
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => db.$disconnect());
