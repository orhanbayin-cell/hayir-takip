import { NextResponse } from "next/server";
import { verify } from "@node-rs/argon2";
import { z } from "zod";
import { db } from "@/lib/db";
import { createSession } from "@/lib/auth/session";
import { decryptTotpSecret, sha256 } from "@/lib/auth/crypto";
import { verifyTotp } from "@/lib/auth/totp";
import { clearFailedAttempts, isRateLimited, recordFailedAttempt } from "@/lib/auth/rate-limit";

export const runtime = "nodejs";

const schema = z.object({ username: z.string().trim().min(1).max(64), password: z.string().min(1).max(200), totp: z.string().optional() });

export async function POST(request: Request) {
  const form = await request.formData();
  const parsed = schema.safeParse({
    username: form.get("username"), password: form.get("password"), totp: form.get("totp") || undefined
  });
  if (!parsed.success) return NextResponse.redirect(new URL("/giris?hata=bilgileri-kontrol-et", request.url), 303);

  const normalizedUsername = parsed.data.username.toLowerCase();
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const attemptKey = sha256(`${normalizedUsername}\\u0000${forwarded}`);
  if (await isRateLimited(attemptKey)) {
    return NextResponse.redirect(new URL("/giris?hata=cok-fazla-deneme", request.url), 303);
  }

  const user = await db.user.findUnique({ where: { username: normalizedUsername } });
  let valid = Boolean(user?.isActive);
  if (valid && user) {
    try { valid = await verify(user.passwordHash, parsed.data.password); } catch { valid = false; }
  }
  if (valid && user?.role === "SUPER_ADMIN" && user.totpEnabledAt) {
    valid = Boolean(user.totpSecretEncrypted && parsed.data.totp && verifyTotp(decryptTotpSecret(user.totpSecretEncrypted), parsed.data.totp));
  }
  if (!valid || !user) {
    await recordFailedAttempt(attemptKey);
    return NextResponse.redirect(new URL("/giris?hata=giris-bilgileri", request.url), 303);
  }

  await clearFailedAttempts(attemptKey);
  await createSession(user.id);
  const requiresTotpSetup = user.role === "SUPER_ADMIN" && !user.totpEnabledAt && user.username !== "yusuf.tunali";
  const destination = user.mustChangePassword
    ? "/sifre-degistir"
    : requiresTotpSetup
      ? "/iki-asamali-dogrulama"
      : user.role === "USER_ADMIN"
        ? "/yonetim/kullanicilar"
        : "/panel";
  return NextResponse.redirect(new URL(destination, request.url), 303);
}
