import type { z } from 'zod';
import { gemini, ProviderError } from './gemini';
import type { AIProvider } from './provider';

export type AIResponse<T> = { data: T | null; source: 'gemini' | 'mock' | 'none'; degraded: boolean };
export async function runAI<T>({
  task, schema, call, mock, demo = process.env.AI_PROVIDER !== 'gemini', primary = gemini, limit = 8000, permit = true,
}: {
  task: keyof AIProvider; schema: z.ZodType<T>; call: (provider: AIProvider, signal: AbortSignal) => Promise<unknown>;
  mock?: AIProvider; demo?: boolean; primary?: AIProvider; limit?: number; permit?: boolean;
}): Promise<AIResponse<T>> {
  const started = Date.now();
  const complete = (data: T | null, source: AIResponse<T>['source'], degraded: boolean) => {
    console.info(JSON.stringify({ task, success: source !== 'none' && (demo || source === 'gemini'), source, latency: Date.now() - started }));
    return { data, source, degraded };
  };
  if (!demo && permit) {
    for (let attempt = 0; attempt < 2; attempt++) {
      const remaining = limit - (Date.now() - started);
      if (remaining <= 0) break;
      const controller = new AbortController();
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        const deadline = new Promise<never>((_, reject) => {
          // Reserve a short retry for a slow response. Fast transient failures leave most of the budget for the retry.
          const firstAttemptBudget = remaining - Math.min(650, Math.floor(remaining * 0.35));
          timer = setTimeout(() => { controller.abort(); reject(new ProviderError(true)); }, attempt === 0 ? firstAttemptBudget : remaining);
        });
        return complete(schema.parse(await Promise.race([call(primary, controller.signal), deadline])), 'gemini', false);
      } catch (error) {
        if (!(error instanceof TypeError || error instanceof ProviderError && error.transient)) break;
      } finally { clearTimeout(timer); }
    }
  }
  if (mock) {
    try { return complete(schema.parse(await call(mock, new AbortController().signal)), 'mock', true); }
    catch { /* The manual form remains available. */ }
  }
  return complete(null, 'none', true);
}
