import { describe, expect, it, vi } from 'vitest';
import { runAI } from '../lib/ai';
import { mockFor } from '../lib/ai/mock';
import { gemini, ProviderError } from '../lib/ai/gemini';
import { draft, explanation } from '../lib/validation';
import { template } from '../lib/ai/template';

const input = { decision: 'RETURN', reason: 'आय प्रमाण दें।', returnItems: ['आय प्रमाण'] } as const;
const mock = mockFor();
const options = { task: 'draftDecisionMessage', schema: draft, mock, demo: false, limit: 45,
  call: (provider: typeof mock, signal: AbortSignal) => provider.draftDecisionMessage({ ...input, returnItems: [...input.returnItems] }, signal) } as const;

describe('AI fallback', () => {
  it.each([
    ['permanent error', () => Promise.reject(new ProviderError(false)), 1],
    ['transient error', () => Promise.reject(new ProviderError(true)), 2],
    ['network error', () => Promise.reject(new TypeError('offline')), 2],
    ['invalid JSON', () => Promise.reject(new SyntaxError()), 1],
    ['invalid shape', () => Promise.resolve({ message: 17 }), 1],
    ['timeout', () => new Promise<never>(() => {}), 2],
  ] as const)('uses demo data after %s', async (_name, response, attempts) => {
    const method = vi.fn(response);
    const reply = await runAI({ ...options, primary: { ...mock, draftDecisionMessage: method } });
    expect(method).toHaveBeenCalledTimes(attempts);
    expect(reply).toMatchObject({ source: 'mock', degraded: true, data: { message: expect.stringContaining(input.reason) } });
  });
  it('uses mock without an outbound request when Gemini credentials are missing', async () => {
    vi.stubEnv('GEMINI_API_KEY', '');
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    try {
      const response = await runAI({ ...options, primary: gemini });
      expect(response).toMatchObject({ source: 'mock', degraded: true });
      expect(fetchMock).not.toHaveBeenCalled();
    } finally { vi.unstubAllGlobals(); vi.unstubAllEnvs(); }
  });
  it('retries a Gemini 429 once and falls back', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'test-key');
    const fetchMock = vi.fn(async () => new Response('{}', { status: 429 }));
    vi.stubGlobal('fetch', fetchMock);
    try {
      const response = await runAI({ ...options, primary: gemini, limit: 1000 });
      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(response.source).toBe('mock');
    } finally { vi.unstubAllGlobals(); vi.unstubAllEnvs(); }
  });
  it('accepts validated provider output and skips the provider in demo or limited mode', async () => {
    const primary = { ...mock, draftDecisionMessage: vi.fn(async () => ({ message: 'प्रमाण भेजें।' })) };
    expect(await runAI({ ...options, primary })).toMatchObject({ source: 'gemini', degraded: false });
    expect(await runAI({ ...options, primary, demo: true })).toMatchObject({ source: 'mock', degraded: true });
    expect(await runAI({ ...options, primary, permit: false })).toMatchObject({ source: 'mock', degraded: true });
    expect(primary.draftDecisionMessage).toHaveBeenCalledTimes(1);
  });
  it('uses the deterministic explanation when the provider fails', async () => {
    const results = [{ key: 'age', observed: 59, required: 60, result: 'FAIL' as const }];
    const reply = await runAI({ task: 'explainEligibility', schema: explanation, demo: false, limit: 100,
      primary: { ...mock, explainEligibility: async () => { throw new ProviderError(false); } },
      call: (provider, signal) => provider.explainEligibility(results, signal) });
    expect(reply).toEqual({ data: null, source: 'none', degraded: true });
    expect(template(results).sentences[0]).toContain('आयु');
  });
  it('returns the intentionally wrong low-confidence income in the demo case', async () => {
    const provider = mockFor({ name: null, dob: null, address: null, bankLast4: null, income: 10000 }, true);
    expect(await provider.extractDocument('', 'INCOME', new AbortController().signal)).toMatchObject({ fields: { income: 100000 }, confidence: { income: 0.42 } });
  });
});
