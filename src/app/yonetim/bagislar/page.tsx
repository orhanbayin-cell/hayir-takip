import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/session";
import { VerificationList } from "@/components/verification-list";

export default async function DonationReviewPage() {
  const session = await requireUser();
  if (session.user.role !== "SUPER_ADMIN") redirect("/panel");
  const donations = await db.donation.findMany({ where: { status: { in: ["PLEDGED", "PAYMENT_REPORTED"] } }, orderBy: { createdAt: "asc" }, take: 100, include: { campaign: { select: { name: true } }, recordedBy: { select: { fullName: true } } } });
  return <main className="min-h-screen px-5 py-8 md:px-12"><div className="mx-auto max-w-6xl"><a href="/yonetim" className="text-sm font-medium text-[var(--brand)]">← Yönetim</a><h1 className="mt-5 text-3xl font-semibold">Doğrulama kuyruğu</h1><p className="mt-2 text-sm text-[var(--muted)]">Ödeme bildirimi ve taahhüt kayıtlarını inceleyin.</p><VerificationList donations={donations.map((donation) => ({ id: donation.id, campaign: donation.campaign.name, donorName: donation.donorName, amount: donation.amount.toString(), currency: donation.currency, status: donation.status, reference: donation.reference ?? "", collector: donation.recordedBy.fullName, createdAt: donation.createdAt.toISOString() }))}/></div></main>;
}
