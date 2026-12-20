import { NextResponse } from "next/server";
import { z } from "zod";
import { apiUser } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { canReadConversation } from "@/lib/auth/conversations";

export const runtime = "nodejs";
const replySchema = z.object({ body: z.string().trim().min(1).max(4000) });

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await apiUser();
  if (!user) return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  const { id } = await context.params;
  const conversation = await db.conversation.findUnique({
    where: { id },
    include: {
      participants: { include: { user: { select: { id: true, fullName: true } } } },
      messages: { orderBy: { createdAt: "asc" }, include: { sender: { select: { id: true, fullName: true } } } }
    }
  });
  const isAdmin = user.role === "SUPER_ADMIN" || user.role === "USER_ADMIN";
  if (!conversation) return NextResponse.json({ error: "Kayıt bulunamadı." }, { status: 404 });
  const member = conversation.participants.some((participant) => participant.userId === user.id);
  if (!canReadConversation(user, { type: conversation.type, participantIds: conversation.participants.map((participant) => participant.userId) })) return NextResponse.json({ error: "Kayıt bulunamadı." }, { status: 404 });
  if (member) await db.conversationParticipant.updateMany({ where: { conversationId: id, userId: user.id }, data: { lastReadAt: new Date() } });
  else if (isAdmin && conversation.type === "FEEDBACK") await db.conversationParticipant.create({ data: { conversationId: id, userId: user.id, lastReadAt: new Date() } });
  return NextResponse.json({
    id: conversation.id, type: conversation.type, status: conversation.status, subject: conversation.subject,
    createdById: conversation.createdById,
    participants: conversation.type === "BROADCAST" ? [] : conversation.participants.map((participant) => ({ id: participant.user.id, fullName: participant.user.fullName })),
    messages: conversation.messages.map((message) => ({ id: message.id, senderId: message.senderId, senderName: message.sender.fullName, body: message.body, createdAt: message.createdAt }))
  });
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await apiUser();
  if (!user) return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  const { id } = await context.params;
  const parsed = replySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Mesaj boş olamaz ve 4.000 karakteri geçemez." }, { status: 400 });
  const conversation = await db.conversation.findUnique({ where: { id }, include: { participants: { select: { userId: true } } } });
  const isAdmin = user.role === "SUPER_ADMIN" || user.role === "USER_ADMIN";
  if (!conversation) return NextResponse.json({ error: "Kayıt bulunamadı." }, { status: 404 });
  const member = conversation.participants.some((participant) => participant.userId === user.id);
  if (!canReadConversation(user, { type: conversation.type, participantIds: conversation.participants.map((participant) => participant.userId) })) return NextResponse.json({ error: "Kayıt bulunamadı." }, { status: 404 });
  if (conversation.type === "BROADCAST") return NextResponse.json({ error: "Toplu duyuruya yanıt verilemez. Bire bir mesaj başlatın." }, { status: 403 });
  const status = conversation.type === "FEEDBACK"
    ? (isAdmin && user.id !== conversation.createdById ? "ANSWERED" : "OPEN")
    : undefined;
  const message = await db.$transaction(async (tx) => {
    const created = await tx.conversationMessage.create({ data: { conversationId: id, senderId: user.id, body: parsed.data.body } });
    await tx.conversation.update({ where: { id }, data: { ...(status ? { status } : {}) } });
    await tx.conversationParticipant.updateMany({ where: { conversationId: id, userId: user.id }, data: { lastReadAt: created.createdAt } });
    await tx.auditLog.create({ data: { actorId: user.id, action: conversation.type === "FEEDBACK" ? "FEEDBACK_REPLIED" : "MESSAGE_REPLIED", entityType: "Conversation", entityId: id, changes: { type: conversation.type } } });
    return created;
  });
  return NextResponse.json({ id: message.id, status }, { status: 201 });
}
