import { db } from "@/lib/db";

export async function isRateLimited(key: string) {
  const attempt = await db.loginAttempt.findUnique({ where: { key } });
  return Boolean(attempt?.lockedUntil && attempt.lockedUntil > new Date());
}

export async function recordFailedAttempt(key: string, maximum = 6, lockMilliseconds = 15 * 60 * 1000) {
  const now = new Date();
  const current = await db.loginAttempt.findUnique({ where: { key } });
  const previous = current?.lockedUntil && current.lockedUntil <= now ? 0 : current?.failures ?? 0;
  const failures = previous + 1;
  await db.loginAttempt.upsert({
    where: { key },
    create: { key, failures, lockedUntil: failures >= maximum ? new Date(now.getTime() + lockMilliseconds) : null },
    update: { failures, lockedUntil: failures >= maximum ? new Date(now.getTime() + lockMilliseconds) : null }
  });
}

export async function clearFailedAttempts(key: string) {
  await db.loginAttempt.deleteMany({ where: { key } });
}
