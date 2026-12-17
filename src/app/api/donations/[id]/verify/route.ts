import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { apiUser } from "@/lib/auth/guards";

export const runtime = "nodejs";
const schema = z.object({ action: z.enum(["verify", "cancel"]), reason: z.string().trim().min(4).max(500).optional() });

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await apiUser();
  if (!user || user.role !== "SUPER_ADMIN") return NextResponse.json({ error: "Yönetici yetkisi gerekli." }, { status: 403 });
  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success || (parsed.data.action === "cancel" && !parsed.data.reason)) return NextResponse.json({ error: "İşlem ve gerekçe bilgilerini kontrol edin." }, { status: 400 });
  const donation = await db.donation.findUnique({ where: { id } });
  if (!donation) return NextResponse.json({ error: "Bağış bulunamadı." }, { status: 404 });
  if (donation.status === "CANCELLED" || donation.status === "PAYMENT_VERIFIED") return NextResponse.json({ error: "Bu kayıt üzerinde işlem yapılamaz." }, { status: 409 });

  const updated = await db.$transaction(async (tx) => {
    const changed = await tx.donation.updateMany({
      where: { id, status: donation.status },
      data: parsed.data.action === "verify"
        ? { status: "PAYMENT_VERIFIED", verifiedById: user.id, verifiedAt: new Date() }
        : { status: "CANCELLED", cancelledById: user.id, cancelledAt: new Date(), cancellationReason: parsed.data.reason }
    });
    if (!changed.count) return null;
    const row = await tx.donation.findUniqueOrThrow({ where: { id } });
    await tx.auditLog.create({ data: { actorId: user.id, action: parsed.data.action === "verify" ? "DONATION_VERIFIED" : "DONATION_CANCELLED", entityType: "Donation", entityId: id, reason: parsed.data.reason, changes: { from: donation.status, to: row.status } } });
    return row;
  });
  if (!updated) return NextResponse.json({ error: "Kayıt başka bir işlemle güncellendi; sayfayı yenileyin." }, { status: 409 });
  return NextResponse.json({ donation: updated });
}
