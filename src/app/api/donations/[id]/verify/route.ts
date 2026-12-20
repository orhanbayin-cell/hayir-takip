import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { apiUser } from "@/lib/auth/guards";

export const runtime = "nodejs";
const schema = z.object({ action: z.enum(["verify", "cancel"]), reason: z.string().trim().min(4).max(500).optional() });

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await apiUser();
  if (!user) return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  const { id } = await context.params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success || (parsed.data.action === "cancel" && !parsed.data.reason)) return NextResponse.json({ error: "İşlem ve en az 4 karakterlik iptal gerekçesi girin." }, { status: 400 });
  const donation = await db.donation.findUnique({ where: { id }, select: { id: true, recordedById: true, status: true } });
  if (!donation) return NextResponse.json({ error: "Bağış bulunamadı." }, { status: 404 });

  const isAdmin = user.role === "SUPER_ADMIN";
  if (parsed.data.action === "verify" && !isAdmin) return NextResponse.json({ error: "Ödeme doğrulama yetkisi baş yöneticiye aittir." }, { status: 403 });
  if (!isAdmin && donation.recordedById !== user.id) return NextResponse.json({ error: "Yalnızca kendi kaydınızı iptal edebilirsiniz." }, { status: 403 });
  if (donation.status === "CANCELLED") return NextResponse.json({ error: "Bu kayıt zaten iptal edilmiş." }, { status: 409 });
  if (parsed.data.action === "verify" && donation.status === "PAYMENT_VERIFIED") return NextResponse.json({ error: "Bu ödeme zaten doğrulanmış." }, { status: 409 });
  if (parsed.data.action === "cancel" && donation.status === "PAYMENT_VERIFIED" && !isAdmin) return NextResponse.json({ error: "Doğrulanmış ödemeyi yalnızca baş yönetici iptal edebilir." }, { status: 403 });

  const updated = await db.$transaction(async (tx) => {
    const changed = await tx.donation.updateMany({
      where: { id, status: donation.status, ...(isAdmin ? {} : { recordedById: user.id }) },
      data: parsed.data.action === "verify"
        ? { status: "PAYMENT_VERIFIED", verifiedById: user.id, verifiedAt: new Date() }
        : { status: "CANCELLED", cancelledById: user.id, cancelledAt: new Date(), cancellationReason: parsed.data.reason }
    });
    if (!changed.count) return null;
    const row = await tx.donation.findUniqueOrThrow({ where: { id } });
    await tx.auditLog.create({
      data: {
        actorId: user.id,
        action: parsed.data.action === "verify" ? "DONATION_VERIFIED" : "DONATION_CANCELLED",
        entityType: "Donation",
        entityId: id,
        reason: parsed.data.reason,
        changes: { from: donation.status, to: row.status }
      }
    });
    return row;
  });
  if (!updated) return NextResponse.json({ error: "Kayıt başka bir işlemle güncellendi; sayfayı yenileyin." }, { status: 409 });
  return NextResponse.json({ donation: updated });
}
