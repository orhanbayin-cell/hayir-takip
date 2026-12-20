import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { apiUser } from "@/lib/auth/guards";

export const runtime = "nodejs";

const schema = z.object({ donorName: z.string().trim().min(2).max(160) });

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await apiUser();
  if (!user) return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });

  const { id } = await context.params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Bağışçı adını kontrol edin." }, { status: 400 });

  const donation = await db.donation.findUnique({ where: { id }, select: { id: true, recordedById: true, donorName: true, status: true } });
  if (!donation) return NextResponse.json({ error: "Bağış kaydı bulunamadı." }, { status: 404 });

  const isAdmin = user.role === "SUPER_ADMIN";
  if (!isAdmin && donation.recordedById !== user.id) return NextResponse.json({ error: "Yalnızca kendi kaydınızı düzeltebilirsiniz." }, { status: 403 });
  if (donation.status === "CANCELLED") return NextResponse.json({ error: "İptal edilmiş kayıt değiştirilemez." }, { status: 409 });
  if (donation.status === "PAYMENT_VERIFIED" && !isAdmin) return NextResponse.json({ error: "Doğrulanmış kaydı yalnızca baş yönetici düzeltebilir." }, { status: 403 });
  if (donation.donorName === parsed.data.donorName) return NextResponse.json({ success: true });

  const updated = await db.$transaction(async (tx) => {
    const changed = await tx.donation.updateMany({
      where: { id, donorName: donation.donorName, status: donation.status, ...(isAdmin ? {} : { recordedById: user.id }) },
      data: { donorName: parsed.data.donorName }
    });
    if (!changed.count) return false;
    await tx.auditLog.create({
      data: {
        actorId: user.id,
        action: "DONATION_DONOR_CORRECTED",
        entityType: "Donation",
        entityId: id,
        reason: "Bağışçı adı düzeltildi",
        changes: { donorName: { from: donation.donorName, to: parsed.data.donorName } }
      }
    });
    return true;
  });
  if (!updated) return NextResponse.json({ error: "Kayıt güncellendi; sayfayı yenileyip tekrar deneyin." }, { status: 409 });
  return NextResponse.json({ success: true, donorName: parsed.data.donorName });
}
