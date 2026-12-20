import { NextResponse } from "next/server";
import { ConversationType } from "@prisma/client";
import { z } from "zod";
import { apiUser } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { canCreateBroadcast } from "@/lib/auth/conversations";

export const runtime = "nodejs";

const createSchema = z.object({
  type: z.nativeEnum(ConversationType),
  subject: z.string().trim().min(2).max(160),
  body: z.string().trim().min(2).max(4000),
  recipientId: z.string().uuid().optional()
});

export async function GET() {
  const user = await apiUser();
  if (!user) return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  const isAdmin = user.role === "SUPER_ADMIN" || user.role === "USER_ADMIN";
  const conversations = await db.conversation.findMany({
    where: isAdmin
      ? { OR: [{ type: "FEEDBACK" }, { participants: { some: { userId: user.id } } }] }
      : { participants: { some: { userId: user.id } } },
    orderBy: { updatedAt: "desc" },
    take: 100,
    include: {
      participants: { include: { user: { select: { id: true, fullName: true } } } },
      messages: { orderBy: { createdAt: "desc" }, take: 1, select: { senderId: true, body: true, createdAt: true } }
    }
  });
  const memberships = await db.conversationParticipant.findMany({
    where: { userId: user.id, conversationId: { in: conversations.map((item) => item.id) } },
    select: { conversationId: true, lastReadAt: true }
  });
  const readAt = new Map(memberships.map((item) => [item.conversationId, item.lastReadAt]));
  return NextResponse.json(conversations.map((item) => {
    const latest = item.messages[0] ?? null;
    const viewedAt = readAt.get(item.id);
    return {
      id: item.id, type: item.type, status: item.status, subject: item.subject,
      createdAt: item.createdAt, updatedAt: item.updatedAt,
      participants: item.type === "BROADCAST" ? [] : item.participants.map((participant) => ({ id: participant.user.id, fullName: participant.user.fullName })),
      latest,
      unread: Boolean(latest && latest.senderId !== user.id && (!viewedAt || latest.createdAt > viewedAt))
    };
  }));
}

export async function POST(request: Request) {
  const user = await apiUser();
  if (!user) return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Konu ve mesajı kontrol edin." }, { status: 400 });
  const input = parsed.data;
  const isAdmin = user.role === "SUPER_ADMIN" || user.role === "USER_ADMIN";

  let recipientIds: string[] = [];
  if (input.type === "DIRECT") {
    if (!input.recipientId || input.recipientId === user.id) return NextResponse.json({ error: "Bir alıcı seçin." }, { status: 400 });
    const recipient = await db.user.findFirst({ where: { id: input.recipientId, isActive: true }, select: { id: true } });
    if (!recipient) return NextResponse.json({ error: "Alıcı hesabı bulunamadı veya aktif değil." }, { status: 404 });
    recipientIds = [user.id, recipient.id];
  } else if (input.type === "BROADCAST") {
    if (!canCreateBroadcast(user.role)) return NextResponse.json({ error: "Toplu mesaj yetkisi gerekli." }, { status: 403 });
    const recipients = await db.user.findMany({ where: { isActive: true }, select: { id: true } });
    recipientIds = [...new Set([user.id, ...recipients.map((recipient) => recipient.id)])];
  } else if (input.type === "FEEDBACK") {
    const admins = await db.user.findMany({
      where: { isActive: true, role: { in: ["SUPER_ADMIN", "USER_ADMIN"] } },
      select: { id: true }
    });
    recipientIds = [...new Set([user.id, ...admins.map((admin) => admin.id)])];
  }

  const conversation = await db.$transaction(async (tx) => {
    const created = await tx.conversation.create({
      data: {
        type: input.type, subject: input.subject, createdById: user.id,
        participants: { create: recipientIds.map((userId) => ({ userId, lastReadAt: userId === user.id ? new Date() : null })) },
        messages: { create: { senderId: user.id, body: input.body } }
      },
      select: { id: true }
    });
    await tx.auditLog.create({
      data: { actorId: user.id, action: input.type === "FEEDBACK" ? "FEEDBACK_CREATED" : "MESSAGE_SENT", entityType: "Conversation", entityId: created.id, changes: { type: input.type, recipientCount: recipientIds.length } }
    });
    return created;
  });
  return NextResponse.json({ id: conversation.id }, { status: 201 });
}
