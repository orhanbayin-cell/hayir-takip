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
  password: z.string().regex(/^\d{8}$/),
  passwordConfirmation: z.string().regex(/^\d{8}$/),
  fullName: z.string().trim().min(3).max(160).optional(),
  username: z.string().trim().toLowerCase().regex(/^[a-z0-9._-]{3,64}$/).optional()
}).refine((value) => value.password === value.passwordConfirmation, {
  path: ["passwordConfirmation"],
  message: "Şifreler aynı olmalıdır."
});

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) {
    return NextResponse.json({ error: "İstek doğrulanamadı." }, { status: 403 });
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Geçici şifre tam 8 rakam olmalı; iki alan eşleşmelidir." }, { status: 400 });

  const expectedToken = process.env.ADMIN_BOOTSTRAP_TOKEN;
  if (!expectedToken || expectedToken.length < 32) {
    return NextResponse.json({ error: "İlk kurulum etkin değil." }, { status: 404 });
  }

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const attemptKey = sha256(`initial-admin\u0000${ip}`);
  try {
    if (await isRateLimited(attemptKey)) {
      return NextResponse.json({ error: "Çok fazla deneme yapıldı. Bir süre sonra tekrar deneyin." }, { status: 429 });
    }

    const supplied = Buffer.from(parsed.data.token);
    const expected = Buffer.from(expectedToken);
    const tokenIsValid = supplied.length === expected.length && timingSafeEqual(supplied, expected);
    if (!tokenIsValid) {
      await recordFailedAttempt(attemptKey);
      return NextResponse.json({ error: "Kurulum kodu doğrulanamadı." }, { status: 403 });
    }
    await clearFailedAttempts(attemptKey);

    const previewSetup = process.env.VERCEL_ENV === "preview";
    const fullName = previewSetup ? parsed.data.fullName ?? "Yusuf Tunalı" : "Yusuf Tunalı";
    const username = previewSetup ? parsed.data.username ?? "yusuf.tunali" : "yusuf.tunali";
    const passwordHash = await hash(parsed.data.password, { memoryCost: 65536, timeCost: 3, parallelism: 1 });
    const user = await db.$transaction(async (tx) => {
      const existing = await tx.user.findFirst({ where: { role: "SUPER_ADMIN" }, select: { id: true } });
      if (existing) return null;

      const created = await tx.user.create({ data: {
        fullName,
        username,
        passwordHash,
        role: "SUPER_ADMIN",
        mustChangePassword: true,
        isActive: true
      } });
      await tx.auditLog.create({ data: { action: "SUPER_ADMIN_BOOTSTRAPPED", entityType: "User", entityId: created.id } });
      return { id: created.id, fullName: created.fullName, username: created.username };
    });

    if (!user) return NextResponse.json({ error: "Baş yönetici hesabı daha önce oluşturulmuş." }, { status: 409 });
    return NextResponse.json({ user, message: "Hesap oluşturuldu. Şimdi giriş yapıp yeni şifrenizi belirleyin ve TOTP kurulumunu tamamlayın." }, { status: 201 });
  } catch (error) {
    const details = error as { code?: unknown; meta?: { code?: unknown } };
    const errorCode = typeof details?.code === "string" ? details.code : "unknown";
    if (errorCode === "P2002") {
      return NextResponse.json({ error: "Baş yönetici hesabı daha önce oluşturulmuş." }, { status: 409 });
    }
    if (errorCode === "P1000") {
      return NextResponse.json({ error: "Veritabanı kimlik bilgileri doğrulanamadı. Yönetici bağlantı ayarlarını kontrol etmeli." }, { status: 503 });
    }
    const databaseCode = typeof details?.meta?.code === "string" ? details.meta.code : "unknown";
    console.error("Initial admin setup failed", {
      type: error instanceof Error ? error.name : "UnknownError",
      code: errorCode,
      databaseCode
    });
    return NextResponse.json({ error: "Veritabanına bağlanılamadı. Lütfen tekrar deneyin." }, { status: 503 });
  }
}
