import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { hash } from "@node-rs/argon2";
import { z } from "zod";
import { db } from "@/lib/db";
import { apiUser } from "@/lib/auth/guards";
import { canManageUser } from "@/lib/auth/permissions";

const schema = z.object({ action: z.enum(["activate", "deactivate", "reset_password", "assign_active_campaigns"]) });
const updateSchema = z.object({
  fullName: z.string().trim().min(3).max(160),
  username: z.string().trim().toLowerCase().regex(/^[a-z0-9._-]{3,64}$/),
  phone: z.preprocess((value) => value === "" ? null : value, z.string().trim().max(32).nullable()),
  role: z.enum(["COLLECTOR", "USER_ADMIN", "SUPER_ADMIN"])
});
const temporaryPassword = () => `Ht-${randomBytes(18).toString("base64url")}-9a`;

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const admin = await apiUser();
  if (!admin || !["SUPER_ADMIN", "USER_ADMIN"].includes(admin.role)) return NextResponse.json({ error: "Yönetici yetkisi gerekli." }, { status: 403 });
  const { id } = await context.params;
  const parsed = updateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Kullanıcı bilgilerini kontrol edin." }, { status: 400 });
  const target = await db.user.findUnique({ where: { id } });
  if (!target) return NextResponse.json({ error: "Kullanıcı bulunamadı." }, { status: 404 });
  if (!canManageUser(admin.role, target.role) || (admin.role === "USER_ADMIN" && parsed.data.role !== "COLLECTOR")) return NextResponse.json({ error: "Bu kullanıcı üzerinde işlem yapma yetkiniz yok." }, { status: 404 });
  if (target.role === "SUPER_ADMIN" && parsed.data.role !== "SUPER_ADMIN") {
    const activeAdmins = await db.user.count({ where: { role: "SUPER_ADMIN", isActive: true } });
    if (target.isActive && activeAdmins < 2) return NextResponse.json({ error: "Sistemde en az bir aktif baş yönetici kalmalıdır." }, { status: 409 });
  }
  const roleChanged = target.role !== parsed.data.role;
  try {
    const user = await db.$transaction(async (tx) => {
      const row = await tx.user.update({ where: { id }, data: { ...parsed.data, username: parsed.data.username.toLowerCase() } });
      if (roleChanged) await tx.session.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: new Date() } });
      await tx.auditLog.create({ data: { actorId: admin.id, action: "USER_UPDATED", entityType: "User", entityId: id, changes: { fields: ["fullName", "username", "phone", "role"], roleChanged } } });
      return row;
    });
    return NextResponse.json({ user: { id: user.id, fullName: user.fullName, username: user.username, phone: user.phone, role: user.role } });
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "P2002") return NextResponse.json({ error: "Bu kullanıcı adı zaten kullanımda." }, { status: 409 });
    throw error;
  }
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const admin = await apiUser();
  if (!admin || !["SUPER_ADMIN", "USER_ADMIN"].includes(admin.role)) return NextResponse.json({ error: "Yönetici yetkisi gerekli." }, { status: 403 });
  const { id } = await context.params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "İşlemi kontrol edin." }, { status: 400 });
  const target = await db.user.findUnique({ where: { id } });
  if (!target) return NextResponse.json({ error: "Kullanıcı bulunamadı." }, { status: 404 });
  if (!canManageUser(admin.role, target.role)) return NextResponse.json({ error: "Bu kullanıcı üzerinde işlem yapma yetkiniz yok." }, { status: 404 });
  if (parsed.data.action === "assign_active_campaigns") {
    const campaigns = await db.campaign.findMany({ where: { status: "ACTIVE" }, select: { id: true, defaultTargetAmount: true } });
    const existing = await db.campaignParticipant.findMany({ where: { userId: id, campaignId: { in: campaigns.map((campaign) => campaign.id) } }, select: { campaignId: true } });
    const existingIds = new Set(existing.map((participant) => participant.campaignId));
    const missing = campaigns.filter((campaign) => !existingIds.has(campaign.id));
    if (missing.length) await db.campaignParticipant.createMany({ data: missing.map((campaign) => ({ campaignId: campaign.id, userId: id, targetAmount: campaign.defaultTargetAmount })) });
    await db.auditLog.create({ data: { actorId: admin.id, action: "USER_ASSIGNED_ACTIVE_CAMPAIGNS", entityType: "User", entityId: id, changes: { campaignCount: missing.length } } });
    return NextResponse.json({ assignedCount: missing.length });
  }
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
