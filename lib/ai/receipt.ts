import { createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { extraction, report, explanation, draft } from '../validation';

const common = { bind: z.string(), source: z.enum(['gemini', 'mock', 'none']) };
const receiptSchema = z.discriminatedUnion('task', [
  z.object({ ...common, task: z.literal('extract'), data: extraction }),
  z.object({ ...common, task: z.literal('report'), data: report }),
  z.object({ ...common, task: z.literal('explain'), data: explanation }),
  z.object({ ...common, task: z.literal('draft'), data: draft }),
]);
type Receipt = z.infer<typeof receiptSchema>;
function sign(body: string) {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error('SESSION_SECRET must contain at least 32 characters');
  return createHmac('sha256', secret).update('ai-receipt:' + body).digest('hex');
}
export function createReceipt(receipt: Receipt) {
  const body = Buffer.from(JSON.stringify(receipt)).toString('base64url');
  return body + '.' + sign(body);
}
export function readReceipt<T extends Receipt['task']>(value: string | null, bind: string, task: T): Extract<Receipt, { task: T }> | null {
  if (!value) return null;
  const [body, signature, extra] = value.split('.');
  if (!body || !signature || extra || !/^[0-9a-f]{64}$/.test(signature)) return null;
  if (!timingSafeEqual(Buffer.from(signature, 'hex'), Buffer.from(sign(body), 'hex'))) return null;
  try {
    const receipt = receiptSchema.parse(JSON.parse(Buffer.from(body, 'base64url').toString()));
    return receipt.bind === bind && receipt.task === task ? receipt as Extract<Receipt, { task: T }> : null;
  } catch { return null; }
}
