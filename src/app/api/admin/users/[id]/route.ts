import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { hash } from "@node-rs/argon2";
import { z } from "zod";
import { db } from "@/lib/db";
import { apiUser } from "@/lib/auth/guards";

const schema = z.object({ action: z.enum(["activate", "deactivate", "reset_password"]) });
const temporaryPassword = () => `Ht-${randomBytes(18).toString("base64url")}-9a`;

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const admin = await apiUser();
  if (!admin || admin.role !== "SUPER_ADMIN") return NextResponse.json({ error: "Yönetici yetkisi gerekli." }, { status: 403 });
  const { id } = await context.params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "İşlemi kontrol edin." }, { status: 400 });
  const target = await db.user.findUnique({ where: { id } });
  if (!target) return NextResponse.json({ error: "Kullanıcı bulunamadı." }, { status: 404 });
  if (target.id === admin.id && parsed.data.action !== "reset_password") return NextResponse.json({ error: "Kendi hesabınızı devre dışı bırakamazsınız." }, { status: 409 });
  if (target.role === "SUPER_ADMIN" && parsed.data.action === "deactivate") {
    const admins = await db.user.count({ where: { role: "SUPER_ADMIN", isActive: true } });
    if (admins < 2) return NextResponse.json({ error: "Sistemde en az bir aktif baş yönetici kalmalıdır." }, { status: 409 });
  }
  if (parsed.data.action === "reset_password") {
    const password = temporaryPassword();
    const passwordHash = await hash(password, { memoryCost: 65536, timeCost: 3, parallelism: 1 });
    await db.$transaction(async (tx) => {
      await tx.user.update({ where: { id }, data: { passwordHash, mustChangePassword: true, totpSecretEncrypted: null, totpEnabledAt: null } });
      await tx.session.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: new Date() } });
      await tx.auditLog.create({ data: { actorId: admin.id, action: "USER_PASSWORD_RESET", entityType: "User", entityId: id } });
    });
    return NextResponse.json({ temporaryPassword: password });
  }
  const isActive = parsed.data.action === "activate";
  const user = await db.$transaction(async (tx) => {
    const row = await tx.user.update({ where: { id }, data: { isActive } });
    if (!isActive) await tx.session.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: new Date() } });
    await tx.auditLog.create({ data: { actorId: admin.id, action: isActive ? "USER_ACTIVATED" : "USER_DEACTIVATED", entityType: "User", entityId: id } });
    return row;
  });
  return NextResponse.json({ id: user.id, isActive: user.isActive });
}
