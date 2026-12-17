import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth/session";
import { decryptTotpSecret, encryptTotpSecret } from "@/lib/auth/crypto";
import { generateTotp, verifyTotp } from "@/lib/auth/totp";
import { clearFailedAttempts, isRateLimited, recordFailedAttempt } from "@/lib/auth/rate-limit";
import { sha256 } from "@/lib/auth/crypto";

export const runtime = "nodejs";

export async function GET() {
  const session = await getSession();
  if (!session || session.user.role !== "SUPER_ADMIN" || session.user.mustChangePassword) return NextResponse.json({ error: "Yetkisiz." }, { status: 403 });
  if (session.user.totpEnabledAt) return NextResponse.json({ error: "İki aşamalı doğrulama zaten etkin." }, { status: 409 });
  let secret: string;
  if (session.user.totpSecretEncrypted) secret = decryptTotpSecret(session.user.totpSecretEncrypted);
  else {
    const setup = generateTotp(session.user.username);
    secret = setup.secret;
    await db.user.update({ where: { id: session.userId }, data: { totpSecretEncrypted: encryptTotpSecret(secret) } });
  }
  return NextResponse.json({ secret, uri: generateTotp(session.user.username, secret).uri }, { headers: { "Cache-Control": "no-store, private", Pragma: "no-cache" } });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session || session.user.role !== "SUPER_ADMIN" || session.user.mustChangePassword || !session.user.totpSecretEncrypted) return NextResponse.json({ error: "Yetkisiz." }, { status: 403 });
  const body = await request.json().catch(() => null);
  const parsed = z.object({ code: z.string().regex(/^\d{6}$/) }).safeParse(body);
  const source = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const rateKey = sha256(`totp-setup\u0000${session.userId}\u0000${source}`);
  if (await isRateLimited(rateKey)) return NextResponse.json({ error: "Çok fazla deneme. 15 dakika sonra tekrar deneyin." }, { status: 429 });
  if (!parsed.success || !verifyTotp(decryptTotpSecret(session.user.totpSecretEncrypted), parsed.data.code)) {
    await recordFailedAttempt(rateKey);
    return NextResponse.json({ error: "Doğrulama kodu geçersiz." }, { status: 400 });
  }
  await clearFailedAttempts(rateKey);
  await db.user.update({ where: { id: session.userId }, data: { totpEnabledAt: new Date() } });
  await db.auditLog.create({ data: { actorId: session.userId, action: "ADMIN_TOTP_ENABLED", entityType: "User", entityId: session.userId } });
  return NextResponse.json({ ok: true });
}
