import { NextResponse } from "next/server";
import { hash } from "@node-rs/argon2";
import { z } from "zod";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth/session";
import { requiresTotp } from "@/lib/auth/totp-policy";

export const runtime = "nodejs";
const schema = z.object({ password: z.string().min(8).max(200), confirm: z.string().min(8).max(200) }).refine((value) => value.password === value.confirm);

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.redirect(new URL("/giris", request.url), 303);
  const form = await request.formData();
  const parsed = schema.safeParse({ password: form.get("password"), confirm: form.get("confirm") });
  if (!parsed.success) return NextResponse.redirect(new URL("/sifre-degistir?hata=sifre-kosullari", request.url), 303);
  const passwordHash = await hash(parsed.data.password);
  await db.user.update({ where: { id: session.userId }, data: { passwordHash, mustChangePassword: false } });
  return NextResponse.redirect(new URL(requiresTotp(session.user) && !session.user.totpEnabledAt ? "/iki-asamali-dogrulama" : session.user.role === "USER_ADMIN" ? "/yonetim/kullanicilar" : "/panel", request.url), 303);
}
