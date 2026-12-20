import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { hash } from "@node-rs/argon2";
import { z } from "zod";
import { db } from "@/lib/db";
import { clearFailedAttempts, isRateLimited, recordFailedAttempt } from "@/lib/auth/rate-limit";
import { sha256 } from "@/lib/auth/crypto";

export const runtime = "nodejs";
export const maxDuration = 30;

const schema = z.object({
  token: z.string().min(32).max(256),
  orhanPassword: z.string().regex(/^[0-9]{8}$/),
  orhanPasswordConfirmation: z.string().regex(/^[0-9]{8}$/),
  yusufPassword: z.string().regex(/^[0-9]{8}$/),
  yusufPasswordConfirmation: z.string().regex(/^[0-9]{8}$/)
}).refine((value) => value.orhanPassword === value.orhanPasswordConfirmation, {
  path: ["orhanPasswordConfirmation"],
  message: "Orhan hesabının geçici şifreleri eşleşmelidir."
}).refine((value) => value.yusufPassword === value.yusufPasswordConfirmation, {
  path: ["yusufPasswordConfirmation"],
  message: "Yusuf Tunalı hesabının geçici şifreleri eşleşmelidir."
});

function matchesToken(suppliedToken: string, expectedToken: string) {
  const supplied = Buffer.from(suppliedToken);
  const expected = Buffer.from(expectedToken);
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

export async function POST(request: Request) {
  if (process.env.VERCEL_ENV !== "production") {
    return NextResponse.json({ error: "Bu kurtarma akışı yalnızca Production ortamında kullanılabilir." }, { status: 404 });
  }

  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) {
    return NextResponse.json({ error: "İstek doğrulanamadı." }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "İki hesap için de aynı ve tam 8 rakamlı geçici şifreler girin." }, { status: 400 });
  }

  const expectedToken = process.env.ADMIN_RECOVERY_TOKEN;
  if (!expectedToken || expectedToken.length < 32) {
    return NextResponse.json({ error: "Hesap kurtarma şu anda kapalı." }, { status: 404 });
  }

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const attemptKey = sha256(`account-recovery:${ip}`);
  try {
    if (await isRateLimited(attemptKey)) {
      return NextResponse.json({ error: "Çok fazla deneme yapıldı. 15 dakika sonra tekrar deneyin." }, { status: 429 });
    }

    if (!matchesToken(parsed.data.token, expectedToken)) {
      await recordFailedAttempt(attemptKey);
      return NextResponse.json({ error: "Kurtarma kodu doğrulanamadı." }, { status: 403 });
    }
    await clearFailedAttempts(attemptKey);

    const [orhanHash, yusufHash] = await Promise.all([
      hash(parsed.data.orhanPassword, { memoryCost: 65536, timeCost: 3, parallelism: 1 }),
      hash(parsed.data.yusufPassword, { memoryCost: 65536, timeCost: 3, parallelism: 1 })
    ]);
    const usedTokenKey = `recovery-used:${sha256(expectedToken)}`;

    await db.$transaction(async (tx) => {
      // The unique key makes the recovery credential single-use, including concurrent requests.
      await tx.loginAttempt.create({ data: { key: usedTokenKey, failures: 1 } });

      const yusuf = await tx.user.findUnique({ where: { username: "yusuf.tunali" } });
      if (!yusuf || yusuf.role !== "SUPER_ADMIN" || !yusuf.isActive) {
        throw new Error("YUSUF_ACCOUNT_UNAVAILABLE");
      }

      const orhan = await tx.user.findUnique({ where: { username: "orhan.bayin" } });
      if (orhan?.role === "SUPER_ADMIN") throw new Error("ORHAN_IS_SUPER_ADMIN");

      const orhanUser = orhan
        ? await tx.user.update({
            where: { id: orhan.id },
            data: {
              fullName: "Orhan Bayın",
              passwordHash: orhanHash,
              role: "USER_ADMIN",
              isActive: true,
              mustChangePassword: true
            }
          })
        : await tx.user.create({
            data: {
              fullName: "Orhan Bayın",
              username: "orhan.bayin",
              passwordHash: orhanHash,
              role: "USER_ADMIN",
              isActive: true,
              mustChangePassword: true
            }
          });

      await tx.session.updateMany({ where: { userId: orhanUser.id, revokedAt: null }, data: { revokedAt: new Date() } });
      await tx.auditLog.create({
        data: {
          action: orhan ? "USER_ADMIN_RECOVERED" : "USER_ADMIN_BOOTSTRAPPED",
          entityType: "User",
          entityId: orhanUser.id,
          changes: { username: "orhan.bayin", role: "USER_ADMIN", mustChangePassword: true }
        }
      });

      await tx.user.update({
        where: { id: yusuf.id },
        data: {
          passwordHash: yusufHash,
          mustChangePassword: true,
          totpSecretEncrypted: null,
          totpEnabledAt: null
        }
      });
      await tx.session.updateMany({ where: { userId: yusuf.id, revokedAt: null }, data: { revokedAt: new Date() } });
      await tx.auditLog.create({
        data: {
          action: "SUPER_ADMIN_RECOVERY_RESET",
          entityType: "User",
          entityId: yusuf.id,
          changes: { passwordReset: true, totpReset: true, sessionsRevoked: true }
        }
      });
    });

    return NextResponse.json({
      ok: true,
      message: "Kurtarma tamamlandı. Her kullanıcı kendi geçici şifresiyle giriş yapıp yeni şifresini belirlemelidir."
    });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    if (code === "P2002") return NextResponse.json({ error: "Bu kurtarma kodu daha önce kullanılmış." }, { status: 409 });
    if (code === "YUSUF_ACCOUNT_UNAVAILABLE") return NextResponse.json({ error: "Yusuf Tunalı'nın etkin baş yönetici hesabı bulunamadı." }, { status: 409 });
    if (code === "ORHAN_IS_SUPER_ADMIN") return NextResponse.json({ error: "Orhan hesabının rolü beklenenden farklı; hiçbir değişiklik yapılmadı." }, { status: 409 });
    const details = error as { code?: unknown; meta?: { code?: unknown } };
    const errorCode = typeof details?.code === "string" ? details.code : "unknown";
    if (errorCode === "P1000") return NextResponse.json({ error: "Veritabanı bağlantısı doğrulanamadı." }, { status: 503 });
    console.error("One-time account recovery failed", {
      type: error instanceof Error ? error.name : "UnknownError",
      code: errorCode,
      databaseCode: typeof details?.meta?.code === "string" ? details.meta.code : "unknown"
    });
    return NextResponse.json({ error: "Hesap kurtarma tamamlanamadı. Hiçbir hesap değiştirilmedi." }, { status: 503 });
  }
}
