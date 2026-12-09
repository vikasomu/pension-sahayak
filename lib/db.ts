import { PrismaClient } from '@prisma/client';
const cache = globalThis as typeof globalThis & { pensionDb?: PrismaClient };
export const db = cache.pensionDb ?? new PrismaClient();
if (process.env.NODE_ENV !== 'production') cache.pensionDb = db;
