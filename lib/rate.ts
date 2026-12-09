import { db } from './db';

export async function allowRate(key: string, limit: number, windowMs: number) {
  const clock = Date.now();
  const start = Math.floor(clock / windowMs) * windowMs;
  const expiresAt = new Date(start + windowMs);
  const bucket = key + ':' + start;
  const rows = await db.$queryRaw<{ count: number }[]>`
    INSERT INTO "RateWindow" ("key","count","expiresAt") VALUES (${bucket},1,${expiresAt})
    ON CONFLICT ("key") DO UPDATE SET "count" = LEAST("RateWindow"."count" + 1, ${limit + 1})
    RETURNING "count"`;
  if (rows[0].count === 1) await db.rateWindow.deleteMany({ where: { expiresAt: { lt: new Date(clock) } } });
  return rows[0].count <= limit;
}
