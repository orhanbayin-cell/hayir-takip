import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { hash } from "@node-rs/argon2";
import { z } from "zod";
import { db } from "@/lib/db";
import { apiUser } from "@/lib/auth/guards";

const schema = z.object({ fullName: z.string().trim().min(3).max(160), username: z.string().trim().toLowerCase().regex(/^[a-z0-9._-]{3,64}$/), phone: z.string().trim().max(32).optional(), role: z.enum(["COLLECTOR", "USER_ADMIN", "SUPER_ADMIN"]).default("COLLECTOR") });
const temporaryPassword = () => `Ht-${randomBytes(18).toString("base64url")}-9a`;

export async function GET() {
  const user = await apiUser();
  if (!user || !["SUPER_ADMIN", "USER_ADMIN"].includes(user.role)) return NextResponse.json({ error: "Yönetici yetkisi gerekli." }, { status: 403 });
  const users = await db.user.findMany({ where: user.role === "USER_ADMIN" ? { role: "COLLECTOR" } : undefined, orderBy: { createdAt: "desc" }, select: { id: true, fullName: true, username: true, phone: true, role: true, isActive: true, mustChangePassword: true, createdAt: true } });
  return NextResponse.json(users);
}

export async function POST(request: Request) {
  const admin = await apiUser();
  if (!admin || !["SUPER_ADMIN", "USER_ADMIN"].includes(admin.role)) return NextResponse.json({ error: "Yönetici yetkisi gerekli." }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Kullanıcı bilgilerini kontrol edin." }, { status: 400 });
  if (admin.role === "USER_ADMIN" && parsed.data.role !== "COLLECTOR") return NextResponse.json({ error: "Ekip yöneticisi yalnızca ekip üyesi oluşturabilir." }, { status: 403 });
  const role = admin.role === "USER_ADMIN" ? "COLLECTOR" : parsed.data.role;
  const password = temporaryPassword();
  const passwordHash = await hash(password, { memoryCost: 65536, timeCost: 3, parallelism: 1 });
  const user = await db.$transaction(async (tx) => {
    const row = await tx.user.create({ data: { ...parsed.data, role, username: parsed.data.username.toLowerCase(), phone: parsed.data.phone || null, passwordHash, mustChangePassword: true } });
    if (admin.role === "USER_ADMIN") {
      const activeCampaigns = await tx.campaign.findMany({ where: { status: "ACTIVE" }, select: { id: true, defaultTargetAmount: true } });
      if (activeCampaigns.length) await tx.campaignParticipant.createMany({ data: activeCampaigns.map((campaign) => ({ campaignId: campaign.id, userId: row.id, targetAmount: campaign.defaultTargetAmount })) });
    }
    await tx.auditLog.create({ data: { actorId: admin.id, action: "USER_CREATED", entityType: "User", entityId: row.id, changes: { username: row.username, role: row.role } } });
    return row;
  }).catch((error: unknown) => {
    if (error instanceof Error && "code" in error && error.code === "P2002") return null;
    throw error;
  });
  if (!user) return NextResponse.json({ error: "Bu kullanıcı adı zaten kullanımda." }, { status: 409 });
  return NextResponse.json({ user: { id: user.id, fullName: user.fullName, username: user.username, role: user.role }, temporaryPassword: password }, { status: 201 });
}
