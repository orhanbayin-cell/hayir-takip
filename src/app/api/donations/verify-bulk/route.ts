import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { apiUser } from "@/lib/auth/guards";

export const runtime = "nodejs";

const schema = z.object({ ids: z.array(z.string().uuid()).min(1).max(100).refine((ids) => new Set(ids).size === ids.length, "Aynı kayıt birden fazla seçilemez.") });

export async function POST(request: Request) {
  const user = await apiUser();
  if (!user || user.role !== "SUPER_ADMIN") return NextResponse.json({ error: "Toplu doğrulama yalnızca baş yönetici Yusuf Tunalı tarafından yapılabilir." }, { status: 403 });
  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "En fazla 100 bildirilen ödeme seçin." }, { status: 400 });

  try {
    await db.$transaction(async (tx) => {
      const rows = await tx.donation.findMany({ where: { id: { in: parsed.data.ids }, status: "PAYMENT_REPORTED" }, select: { id: true, status: true } });
      if (rows.length !== parsed.data.ids.length) throw new Error("STALE_SELECTION");
      const now = new Date();
      for (const row of rows) {
        const updated = await tx.donation.updateMany({ where: { id: row.id, status: "PAYMENT_REPORTED" }, data: { status: "PAYMENT_VERIFIED", verifiedById: user.id, verifiedAt: now } });
        if (!updated.count) throw new Error("STALE_SELECTION");
        await tx.auditLog.create({ data: { actorId: user.id, action: "DONATION_VERIFIED", entityType: "Donation", entityId: row.id, changes: { from: row.status, to: "PAYMENT_VERIFIED", bulk: true } } });
      }
    });
  } catch (error) {
    if (error instanceof Error && error.message === "STALE_SELECTION") return NextResponse.json({ error: "Bazı kayıtlar artık doğrulanabilir durumda değil. Sayfayı yenileyip seçimi tekrar yapın." }, { status: 409 });
    throw error;
  }
  return NextResponse.json({ verified: parsed.data.ids.length });
}
