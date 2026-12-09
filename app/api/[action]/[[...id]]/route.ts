import { createHash } from 'node:crypto';
import { compare } from 'bcryptjs';
import { Prisma } from '@prisma/client';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { endSession, sessionUser, startSession } from '@/lib/auth';
import { db } from '@/lib/db';
import { allowRate } from '@/lib/rate';
import { aiInput, loginSchema, workflowInput } from '@/lib/validation';
import { applicationFor } from '@/lib/data';
import { confirm, WorkflowError } from '@/lib/workflow';
import { assist } from '@/lib/assist';

export const runtime = 'nodejs';
export const maxDuration = 20;
const routeParams = z.object({ action: z.enum(['login', 'logout', 'change', 'assist']), id: z.tuple([z.string().regex(/^[a-z0-9]{1,40}$/)]).optional() });
const fallbackHash = '$2b$12$LQv3c1yqBWVHxkd0LHAkCOY.QNVtAva9HS20RjwQJXj1nwb4D0CAq';
const error = (status: number, code: string) => NextResponse.json({ error: code }, { status });
export async function POST(request: Request, context: { params: Promise<{ action: string; id?: string[] }> }) {
  const origin = request.headers.get('origin');
  const expected = new URL(process.env.APP_BASE_URL || request.url).origin;
  if (origin !== expected || !request.headers.get('content-type')?.startsWith('application/json')) return error(403, 'forbidden');
  if (Number(request.headers.get('content-length')) > 430000) return error(413, 'tooLarge');
  const route = routeParams.safeParse(await context.params);
  if (!route.success) return error(404, 'missing');
  const { action, id } = route.data;
  try {
    const body = await request.text();
    if (body.length > 430000) return error(413, 'tooLarge');
    const value: unknown = JSON.parse(body);
    if (action === 'login' && !id) {
      const { username, password } = loginSchema.parse(value);
      const ip = createHash('sha256').update(request.headers.get('x-vercel-forwarded-for') ?? 'local').digest('hex');
      if (!await allowRate('login-ip:' + ip, 60, 60000) || !await allowRate('login-account:' + username, 12, 60000)) return error(429, 'rateLimit');
      const user = await db.user.findUnique({ where: { username } });
      const valid = await compare(password, user?.passwordHash ?? fallbackHash);
      if (!user || !valid) return error(401, 'badLogin');
      await startSession(user.id);
      return NextResponse.json({ ok: true });
    }
    const user = await sessionUser();
    if (!user) return error(401, 'forbidden');
    if (action === 'logout' && !id) {
      z.object({}).strict().parse(value);
      await endSession();
      return NextResponse.json({ ok: true });
    }
    if (!id || (action !== 'assist' && action !== 'change')) return error(404, 'missing');
    const application = await applicationFor(user, id[0]);
    if (!application) return error(404, 'missing');
    if (action === 'assist') {
      const input = aiInput.parse(value);
      const permit = await allowRate('ai:' + user.id, 20, 60000);
      const result = await assist(application, user.id, input, permit);
      await db.auditLog.create({ data: { applicationId: application.id, userId: user.id, step: application.currentStep,
        action: 'AI_USED', aiSuggestionJson: { task: input.task, source: result.source, degraded: result.degraded } } });
      return NextResponse.json(result);
    }
    await confirm(application, user, workflowInput.parse(value));
    return NextResponse.json({ ok: true });
  } catch (issue) {
    if (issue instanceof SyntaxError || issue instanceof z.ZodError) return error(400, 'invalid');
    if (issue instanceof WorkflowError) return error(issue.status, issue.code);
    if (issue instanceof Prisma.PrismaClientKnownRequestError && issue.code === 'P2025') return error(409, 'stale');
    console.error('Request failed', issue instanceof Error ? issue.name : 'UnknownError');
    return error(500, 'serverError');
  }
}
