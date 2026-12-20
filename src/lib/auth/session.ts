import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { newOpaqueToken, sha256 } from "@/lib/auth/crypto";
import { requiresTotp } from "@/lib/auth/totp-policy";

export const SESSION_COOKIE = "hayir_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 12;

export async function createSession(userId: string) {
  const token = newOpaqueToken();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await db.session.create({ data: { userId, tokenHash: sha256(token), expiresAt } });
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt
  });
}

export async function getSession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = await db.session.findUnique({
    where: { tokenHash: sha256(token) },
    include: { user: true }
  });
  if (!session || session.revokedAt || session.expiresAt <= new Date() || !session.user.isActive) return null;
  return session;
}

export async function requireUser() {
  const session = await getSession();
  if (!session) redirect("/giris");
  if (session.user.mustChangePassword) redirect("/sifre-degistir");
  if (requiresTotp(session.user) && !session.user.totpEnabledAt) redirect("/iki-asamali-dogrulama");
  return session;
}

export async function revokeCurrentSession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await db.session.updateMany({ where: { tokenHash: sha256(token), revokedAt: null }, data: { revokedAt: new Date() } });
  jar.delete(SESSION_COOKIE);
}
