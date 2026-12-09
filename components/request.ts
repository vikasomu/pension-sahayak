'use client';

import { useState } from 'react';
import { useAIStatus } from './shell';

export function useRequest() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [degraded, setDegraded] = useState(false);
  const setAI = useAIStatus();
  async function send<T>(path: string, body: unknown, ai = false): Promise<T | null> {
    setPending(true);
    setError(null);
    try {
      const response = await fetch('/api/' + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const reply = await response.json() as T & { error?: string; degraded?: boolean };
      if (!response.ok) {
        setError(reply.error ?? 'serverError');
        if (ai) { setDegraded(true); setAI(false); }
        return null;
      }
      if (ai) { setDegraded(Boolean(reply.degraded)); setAI(!reply.degraded); }
      return reply;
    } catch {
      setError('serverError');
      if (ai) { setDegraded(true); setAI(false); }
      return null;
    } finally { setPending(false); }
  }
  return { pending, error, degraded, send };
}
