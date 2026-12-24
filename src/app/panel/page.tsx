import { redirect } from "next/navigation";
import Link from "next/link";
import { Prisma } from "@prisma/client";
import { HandHeart, LogOut, ShieldCheck } from "lucide-react";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/session";
import { formatMoney } from "@/lib/money";

export default async function DashboardPage() {
  const session = await requireUser();
  const user = session.user;
  const campaign = await db.campaign.findFirst({ where: { status: "ACTIVE", ...(user.role === "COLLECTOR" ? { participants: { some: { userId: user.id } } } : {}) }, orderBy: { startDate: "desc" } });
  if (!campaign) return <main className="min-h-screen p-6 md:p-12"><header className="mx-auto flex max-w-6xl items-center justify-between"><Brand/><div className="flex items-center gap-3"><Link href="/bagislarim" className="rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 text-sm font-medium">Bağışlarım</Link><Link href="/taahhutler" className="rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 text-sm font-medium">Taahhütler</Link><Link href="/yardim-turleri" className="rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 text-sm font-medium">Yardım türleri</Link><Link href="/geri-bildirim" className="rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 text-sm font-medium">Geri bildirim</Link><Link href="/mesajlar" className="rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 text-sm font-medium">Mesajlar</Link><Link href="/#release-history" className="rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 text-sm font-medium">Sürüm geçmişi</Link>{user.role === "USER_ADMIN" && <Link href="/yonetim/kullanicilar" className="rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 text-sm font-medium">Ekip</Link>}{user.role === "SUPER_ADMIN" && <><Link href="/yonetim" className="rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 text-sm font-medium">Ayarlar</Link><Link href="/yonetim/finans" className="rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 text-sm font-medium">Bağış izleme özeti</Link></>}<Logout/></div></header><section className="mx-auto mt-12 max-w-6xl rounded-3xl border border-[var(--line)] bg-white p-8"><h1 className="text-2xl font-semibold">Henüz aktif kampanya yok</h1><p className="mt-2 text-[var(--muted)]">Kampanya aktif edildiğinde bağış takibi burada görünecek.</p>{user.role === "SUPER_ADMIN" && <Link href="/yonetim" className="mt-6 inline-flex rounded-xl bg-[var(--brand)] px-4 py-3 text-sm font-semibold text-white">Kampanya kurulumuna git</Link>}</section></main>;

  const participant = user.role === "COLLECTOR" ? await db.campaignParticipant.findUnique({ where: { campaignId_userId: { campaignId: campaign.id, userId: user.id } } }) : null;
  if (user.role === "COLLECTOR" && !participant) redirect("/giris?hata=kampanya-atamasi-yok");
  const where = { campaignId: campaign.id, ...((user.role === "COLLECTOR" || user.role === "USER_ADMIN") ? { recordedById: user.id } : {}) };
  const [pledged, reported, verified, recent, donorNames, personalDonations, channelDonations, tryRate] = await Promise.all([
    db.donation.aggregate({ where: { ...where, status: "PLEDGED" }, _sum: { amountUsd: true }, _count: { id: true } }),
    db.donation.aggregate({ where: { ...where, status: "PAYMENT_REPORTED" }, _sum: { amountUsd: true }, _count: { id: true } }),
    db.donation.aggregate({ where: { ...where, status: "PAYMENT_VERIFIED" }, _sum: { amountUsd: true } }),
    db.donation.findMany({ where, orderBy: { createdAt: "desc" }, take: 6, select: { id: true, donorName: true, amount: true, currency: true, status: true, createdAt: true } }),
    db.donation.findMany({ where: { ...where, status: { not: "CANCELLED" } }, distinct: ["donorName"], select: { donorName: true } }),
    db.donation.findMany({ where: { campaignId: campaign.id, recordedById: user.id, status: { not: "CANCELLED" } }, select: { donorName: true, amountUsd: true, status: true } }),
    db.donation.findMany({ where: { ...where, status: { not: "CANCELLED" } }, select: { channel: true, amountUsd: true, status: true } }),
    db.campaignExchangeRate.findFirst({ where: { campaignId: campaign.id, currency: "TRY", validTo: null }, orderBy: { validFrom: "desc" }, select: { usdPerUnit: true } }).then((rate) => rate?.usdPerUnit ?? null)
  ]);
  const donorCount = donorNames.length;
  const personalDonors = new Map<string, { count: number; pledged: Prisma.Decimal; reported: Prisma.Decimal; verified: Prisma.Decimal }>();
  for (const donation of personalDonations) {
    const current = personalDonors.get(donation.donorName) ?? { count: 0, pledged: new Prisma.Decimal(0), reported: new Prisma.Decimal(0), verified: new Prisma.Decimal(0) };
    current.count += 1;
    if (donation.status === "PLEDGED") current.pledged = current.pledged.plus(donation.amountUsd);
    if (donation.status === "PAYMENT_REPORTED") current.reported = current.reported.plus(donation.amountUsd);
    if (donation.status === "PAYMENT_VERIFIED") current.verified = current.verified.plus(donation.amountUsd);
    personalDonors.set(donation.donorName, current);
  }
  const personalDonorRows = Array.from(personalDonors, ([donorName, values]) => ({ donorName, ...values })).sort((a, b) => b.verified.plus(b.reported).comparedTo(a.verified.plus(a.reported))).slice(0, 5);
  const campaignTarget = user.role === "SUPER_ADMIN" ? await db.campaignParticipant.aggregate({ where: { campaignId: campaign.id }, _sum: { targetAmount: true } }) : null;
  const target = user.role === "SUPER_ADMIN" ? campaignTarget?._sum.targetAmount ?? new Prisma.Decimal(0) : participant?.targetAmount ?? campaign.defaultTargetAmount;
  const collected = verified._sum.amountUsd ?? new Prisma.Decimal(0);
  const percentage = new Prisma.Decimal(target).gt(0) ? Math.min(new Prisma.Decimal(collected).div(target).mul(100).toNumber(), 100) : 0;
  const remaining = new Prisma.Decimal(target).minus(collected).gt(0) ? new Prisma.Decimal(target).minus(collected) : new Prisma.Decimal(0);
  const items = [
    ["Hedef", formatMoney(target, "USD")],
    ["Taahhüt", formatMoney(pledged._sum.amountUsd ?? "0", "USD")],
    ["Ödeme bildirildi", formatMoney(reported._sum.amountUsd ?? "0", "USD")],
    ["Doğrulandı", formatMoney(collected, "USD")]
  ];
  const reportedAndVerified = new Prisma.Decimal(collected).plus(reported._sum.amountUsd ?? "0");
  const reportedAndVerifiedPercentage = new Prisma.Decimal(target).gt(0) ? Math.min(reportedAndVerified.div(target).mul(100).toNumber(), 100) : 0;
  const statusChartItems = [
    { label: "Taahhüt", value: new Prisma.Decimal(pledged._sum.amountUsd ?? "0"), color: "bg-amber-500" },
    { label: "Ödeme bildirildi", value: new Prisma.Decimal(reported._sum.amountUsd ?? "0"), color: "bg-sky-600" },
    { label: "Doğrulandı", value: new Prisma.Decimal(collected), color: "bg-[var(--brand)]" }
  ];
  const statusChartMax = Prisma.Decimal.max(...statusChartItems.map((item) => item.value), new Prisma.Decimal(1));
  const channelSummary = new Map<string, { pledged: Prisma.Decimal; reported: Prisma.Decimal; verified: Prisma.Decimal }>();
  for (const donation of channelDonations) {
    const current = channelSummary.get(donation.channel) ?? { pledged: new Prisma.Decimal(0), reported: new Prisma.Decimal(0), verified: new Prisma.Decimal(0) };
    if (donation.status === "PLEDGED") current.pledged = current.pledged.plus(donation.amountUsd);
    if (donation.status === "PAYMENT_REPORTED") current.reported = current.reported.plus(donation.amountUsd);
    if (donation.status === "PAYMENT_VERIFIED") current.verified = current.verified.plus(donation.amountUsd);
    channelSummary.set(donation.channel, current);
  }
  const channelRows = ["CASH", "ONLINE", "ASSOCIATION_BANK"].map((channel) => ({ channel, ...(channelSummary.get(channel) ?? { pledged: new Prisma.Decimal(0), reported: new Prisma.Decimal(0), verified: new Prisma.Decimal(0) }) }));
  let adminSummaries: AdminPersonSummaryData[] = [];
  if (user.role === "SUPER_ADMIN") {
    const [people, participantTargets, allDonations] = await Promise.all([
      db.user.findMany({
        where: { OR: [{ id: user.id }, { participations: { some: { campaignId: campaign.id } } }, { donations: { some: { campaignId: campaign.id } } }] },
        select: { id: true, fullName: true, role: true },
        orderBy: { fullName: "asc" }
      }),
      db.campaignParticipant.findMany({ where: { campaignId: campaign.id }, select: { userId: true, targetAmount: true } }),
      db.donation.findMany({
        where: { campaignId: campaign.id, status: { not: "CANCELLED" } },
        orderBy: { createdAt: "desc" },
        select: { id: true, recordedById: true, donorName: true, amount: true, amountUsd: true, currency: true, channel: true, status: true, createdAt: true }
      })
    ]);
    const targetsByUser = new Map(participantTargets.map((row) => [row.userId, row.targetAmount]));
    const donationsByUser = new Map<string, typeof allDonations>();
    for (const donation of allDonations) {
      const current = donationsByUser.get(donation.recordedById) ?? [];
      current.push(donation);
      donationsByUser.set(donation.recordedById, current);
    }
    adminSummaries = people.map((person) => ({
      id: person.id,
      fullName: person.fullName,
      role: person.role,
      target: targetsByUser.get(person.id) ?? campaign.defaultTargetAmount,
      targetSource: targetsByUser.has(person.id) ? "Kişisel hedef" : "Varsayılan kişi hedefi",
      donations: donationsByUser.get(person.id) ?? []
    }));
  }
  return <main className="min-h-screen px-5 py-7 md:px-12 md:py-10">
    <header className="mx-auto flex max-w-6xl items-center justify-between"><Brand/><div className="flex items-center gap-3">{user.role === "USER_ADMIN" && <Link href="/yonetim/kullanicilar" className="rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 text-sm font-medium">Ekip</Link>}{user.role === "SUPER_ADMIN" && <><Link href="/yonetim/finans" className="rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 text-sm font-medium">Bağış izleme</Link><Link href="/yonetim/bagislar" className="hidden rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 text-sm font-medium sm:inline">Doğrulama</Link><Link href="/yonetim" className="rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 text-sm font-medium">Ayarlar</Link></>}<span className="hidden text-sm text-[var(--muted)] sm:inline">{user.fullName}</span><Logout/></div></header>
    <div className="mx-auto mt-10 max-w-6xl">
      <p className="text-sm font-medium text-[var(--brand)]">{campaign.name}</p><div className="mt-2 flex flex-wrap items-end justify-between gap-4"><div><h1 className="text-3xl font-semibold tracking-tight">Merhaba, {user.fullName.split(" ")[0]}</h1><p className="mt-2 text-sm text-[var(--muted)]">{user.role === "SUPER_ADMIN" ? "Genel kampanya ve kişi bazında ilerlemeyi takip edin." : "Bağışlarınızı ve kampanya ilerlemesini takip edin."}</p></div><div className="flex flex-wrap gap-2"><Link href="/bagislarim" className="rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 text-sm font-medium">Bağışlarım</Link><Link href="/taahhutler" className="rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 text-sm font-medium">Taahhütler</Link><Link href="/yardim-turleri" className="rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 text-sm font-medium">Yardım türleri</Link><Link href="/geri-bildirim" className="rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 text-sm font-medium">Geri bildirim</Link><Link href="/mesajlar" className="rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 text-sm font-medium">Mesajlar</Link><Link href="/#release-history" className="rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 text-sm font-medium">Sürüm geçmişi</Link><Link href="/bagis/yeni" className="rounded-xl bg-[var(--brand)] px-4 py-3 text-sm font-semibold text-white">+ Bağış ekle</Link></div></div>
      {user.role === "SUPER_ADMIN" && <section className="mt-7 rounded-3xl border border-[var(--line)] bg-white p-5 md:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-sm font-medium text-[var(--brand)]">Yönetici panosu</p><h2 className="mt-1 text-xl font-semibold">Şimdi takip edilecekler</h2><p className="mt-1 text-sm text-[var(--muted)]">Bekleyen işleri buradan açıp tamamlayabilirsiniz.</p></div><Link href="/yonetim/finans" className="rounded-xl border border-[var(--line)] px-4 py-2.5 text-sm font-semibold">Tüm kampanya özetini gör</Link></div>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          <article className="rounded-2xl bg-[var(--background)] p-4"><p className="text-sm text-[var(--muted)]">Ödeme kontrolü bekliyor</p><p className="mt-1 text-xl font-semibold">{reported._count.id} kayıt</p><p className="mt-1 text-sm text-[var(--muted)]">{formatMoney(reported._sum.amountUsd ?? "0", "USD")}</p><Link href="/yonetim/bagislar" className="mt-3 inline-flex rounded-lg bg-[var(--brand)] px-3 py-2 text-sm font-semibold text-white">Kontrol et →</Link></article>
          <article className="rounded-2xl bg-[var(--background)] p-4"><p className="text-sm text-[var(--muted)]">Ödeme bekleyen taahhüt</p><p className="mt-1 text-xl font-semibold">{pledged._count.id} kayıt</p><p className="mt-1 text-sm text-[var(--muted)]">{formatMoney(pledged._sum.amountUsd ?? "0", "USD")}</p><Link href="/yonetim/finans#bagis-ayrintilari" className="mt-3 inline-flex rounded-lg border border-[var(--line)] bg-white px-3 py-2 text-sm font-semibold">Listeyi aç →</Link></article>
          <article className="rounded-2xl bg-[var(--background)] p-4"><p className="text-sm text-[var(--muted)]">Ekip ve kişi bazında ilerleme</p><p className="mt-1 text-base font-semibold">Kim ne kadar toplamış?</p><p className="mt-1 text-sm text-[var(--muted)]">Bildirilen ve doğrulanan tutarları birlikte görün.</p><a href="#ekip-kisa-ozet" className="mt-3 inline-flex rounded-lg border border-[var(--line)] bg-white px-3 py-2 text-sm font-semibold">Ekip özetine git ↓</a></article>
        </div>
        <div className="mt-4 rounded-2xl border border-[var(--line)] p-4"><div className="flex flex-wrap items-baseline justify-between gap-2"><h3 className="font-semibold">Bağış durumu özeti</h3><p className="text-xs text-[var(--muted)]">Çubuklar en yüksek tutara göre ölçeklenir.</p></div><div className="mt-4 space-y-3">{statusChartItems.map((item) => { const width = Math.min(item.value.div(statusChartMax).mul(100).toNumber(), 100); return <div key={item.label}><div className="flex justify-between gap-3 text-sm"><span>{item.label}</span><span className="font-semibold">{formatMoney(item.value, "USD")}</span></div><div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-[var(--background)]"><div className={`h-full rounded-full ${item.color}`} style={{ width: `${width}%` }}/></div></div>; })}</div></div>
        <div id="ekip-kisa-ozet" className="mt-4 scroll-mt-6 rounded-2xl border border-[var(--line)] p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2"><h3 className="font-semibold">Kişi bazında ilerleme</h3><p className="text-xs text-[var(--muted)]">Ödeme bildirimi ve doğrulama ayrı gösterilir.</p></div>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {[...adminSummaries].map((person) => {
              const pledged = person.donations.filter((row) => row.status === "PLEDGED").reduce((sum, row) => sum.plus(row.amountUsd), new Prisma.Decimal(0));
              const reported = person.donations.filter((row) => row.status === "PAYMENT_REPORTED").reduce((sum, row) => sum.plus(row.amountUsd), new Prisma.Decimal(0));
              const verifiedAmount = person.donations.filter((row) => row.status === "PAYMENT_VERIFIED").reduce((sum, row) => sum.plus(row.amountUsd), new Prisma.Decimal(0));
              const totalProgress = verifiedAmount.plus(reported);
              const verifiedPercent = person.target.gt(0) ? Math.min(verifiedAmount.div(person.target).mul(100).toNumber(), 100) : 0;
              const reportedPercent = person.target.gt(0) ? Math.min(reported.div(person.target).mul(100).toNumber(), 100) : 0;
              const totalPercent = person.target.gt(0) ? Math.min(totalProgress.div(person.target).mul(100).toNumber(), 100) : 0;
              return { person, pledged, reported, verifiedAmount, totalProgress, verifiedPercent, reportedPercent, totalPercent };
            }).sort((a, b) => b.totalProgress.comparedTo(a.totalProgress) || a.person.fullName.localeCompare(b.person.fullName, "tr")).map(({ person, pledged, reported, verifiedAmount, verifiedPercent, reportedPercent, totalPercent }) => (
              <article key={person.id} className="rounded-xl bg-[var(--background)] p-3">
                <div className="flex items-start justify-between gap-3"><div><p className="text-sm font-semibold">{person.fullName}</p><p className="mt-0.5 text-xs text-[var(--muted)]">{person.role === "SUPER_ADMIN" ? "Baş yönetici" : "Ekip üyesi"} · Hedef {formatMoney(person.target, "USD")}</p></div><p className="shrink-0 text-right text-xs font-semibold">%{totalPercent.toFixed(1)}<span className="block font-normal text-[var(--muted)]">bildirilen dahil</span></p></div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-white"><div className="h-full rounded-full bg-sky-600" style={{ width: String(totalPercent) + "%" }}/></div>
                <p className="mt-2 text-xs text-[var(--muted)]">Doğrulandı {formatMoney(verifiedAmount, "USD")} · Bildirildi {formatMoney(reported, "USD")}</p>
                <p className="mt-1 text-xs text-[var(--muted)]">Taahhüt {formatMoney(pledged, "USD")} · Bildirilen hedef %{reportedPercent.toFixed(1)} · Resmî ilerleme %{verifiedPercent.toFixed(1)}</p>
              </article>
            ))}
          </div>
          {adminSummaries.length === 0 && <p className="mt-3 text-sm text-[var(--muted)]">Henüz kampanyaya katılan ekip üyesi veya bağış kaydı yok.</p>}
        </div>
      </section>}
      <section className="mt-7 rounded-3xl border border-[var(--line)] bg-white p-6"><div className="flex items-center justify-between"><div><p className="text-sm text-[var(--muted)]">Resmî ilerleme · onaylanan ödemeler</p><p className="mt-1 text-2xl font-semibold">{percentage.toFixed(1)}%</p></div><p className="text-right text-sm text-[var(--muted)]">Kalan {formatMoney(remaining, "USD")}{tryRate && <span className="block text-xs">≈ {formatMoney(remaining.div(tryRate), "TRY")} güncel</span>}</p></div><div className="mt-4 h-2.5 overflow-hidden rounded-full bg-[var(--brand-soft)]"><div className="h-full rounded-full bg-[var(--brand)]" style={{ width: `${percentage}%` }}/></div><p className="mt-2 text-xs text-[var(--muted)]">Hedef {formatMoney(target, "USD")}{tryRate && <> · yaklaşık {formatMoney(target.div(tryRate), "TRY")}</>} · Doğrulanan {formatMoney(collected, "USD")}{tryRate && <> · yaklaşık {formatMoney(collected.div(tryRate), "TRY")}</>}</p><p className="mt-1 text-xs text-[var(--muted)]">TL karşılıkları kampanyanın güncel kuruyla gösterilir. Resmî yüzde yalnızca baş yönetici ödemeyi kontrol edip onaylayınca artar.</p>{new Prisma.Decimal(reported._sum.amountUsd ?? "0").gt(0) && <p className="mt-1 text-sm text-[var(--brand)]">{formatMoney(reported._sum.amountUsd ?? "0", "USD")} ödeme bildirildi; doğrulama sonrası hedef yüzdesine eklenecek.</p>}</section>
      <section className="mt-4 rounded-2xl border border-[var(--line)] bg-white p-5"><div className="flex items-center justify-between gap-3"><div><p className="text-sm text-[var(--muted)]">Tahmini ilerleme · bildirilenler dahil</p><p className="mt-1 text-lg font-semibold">{reportedAndVerifiedPercentage.toFixed(1)}%</p></div><p className="text-right text-xs text-[var(--muted)]">Doğrulanmış + ödeme bildirildi<br/>{formatMoney(reportedAndVerified, "USD")}{tryRate && <><br/>≈ {formatMoney(reportedAndVerified.div(tryRate), "TRY")} güncel</>}</p></div><div className="mt-3 h-2 overflow-hidden rounded-full bg-[var(--brand-soft)]"><div className="h-full rounded-full bg-sky-600" style={{ width: `${reportedAndVerifiedPercentage}%` }}/></div><p className="mt-2 text-xs text-[var(--muted)]">Bildirilen ödemeler henüz onaylanmadı. Resmî hedefe yalnızca baş yöneticinin doğruladığı tutar eklenir.</p></section>
      <section className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{items.map(([label, value]) => <article key={label} className="rounded-2xl border border-[var(--line)] bg-white p-5"><p className="text-sm text-[var(--muted)]">{label}</p><p className="mt-2 text-xl font-semibold">{value}</p>{tryRate && label === "Hedef" && <p className="mt-1 text-xs text-[var(--muted)]">≈ {formatMoney(new Prisma.Decimal(target).div(tryRate), "TRY")} güncel</p>}{tryRate && label === "Doğrulandı" && <p className="mt-1 text-xs text-[var(--muted)]">≈ {formatMoney(new Prisma.Decimal(collected).div(tryRate), "TRY")} güncel</p>}</article>)}</section>
      <section className="mt-5 rounded-3xl border border-[var(--line)] bg-white p-5">
        <div><h2 className="font-semibold">Ödeme kanalına göre toplam</h2><p className="mt-1 text-xs text-[var(--muted)]">Bildirilen ve doğrulanan ödemeler. Taahhütler ayrıca gösterilir.</p></div>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">{channelRows.map((item) => {
          const paid = item.reported.plus(item.verified);
          return <article key={item.channel} className="rounded-2xl bg-[var(--background)] p-4">
            <p className="text-sm text-[var(--muted)]">{channelLabel(item.channel)}</p>
            <p className="mt-1 text-lg font-semibold">{formatMoney(paid, "USD")}</p>
            {tryRate && <p className="mt-0.5 text-xs text-[var(--muted)]">≈ {formatMoney(paid.div(tryRate), "TRY")} güncel</p>}
            <p className="mt-2 text-xs text-[var(--muted)]">Bildirildi {formatMoney(item.reported, "USD")} · Doğrulandı {formatMoney(item.verified, "USD")}</p>
            {item.pledged.gt(0) && <p className="mt-1 text-xs text-[var(--muted)]">Taahhüt {formatMoney(item.pledged, "USD")}</p>}
          </article>;
        })}</div>
      </section>
      {personalDonorRows.length > 0 && <section className="mt-7 rounded-3xl border border-[var(--line)] bg-white p-6"><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-semibold">Kendi bağışçılarım</h2><p className="mt-1 text-sm text-[var(--muted)]">Yalnızca sizin kaydettiğiniz bağışların özeti.</p></div><Link href="/bagislarim" className="text-sm font-semibold text-[var(--brand)]">Tümünü gör →</Link></div><div className="mt-3 divide-y divide-[var(--line)]">{personalDonorRows.map((donor) => <div key={donor.donorName} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><p className="font-medium">{donor.donorName}</p><p className="text-xs text-[var(--muted)]">{donor.count} bağış kaydı · bildirildi {formatMoney(donor.reported, "USD")} · doğrulandı {formatMoney(donor.verified, "USD")}</p></div><p className="text-sm font-semibold">{formatMoney(donor.pledged.plus(donor.reported).plus(donor.verified), "USD")}</p></div>)}</div></section>}
      {user.role === "SUPER_ADMIN" && <section id="ekip-ozetleri" className="mt-7 scroll-mt-6"><div className="mb-4"><h2 className="text-xl font-semibold">Kişi bazında özetler</h2><p className="mt-1 text-sm text-[var(--muted)]">Baş yönetici ve kampanyaya katılan ekip üyeleri, kendi panelindeki özetle aynı biçimde listelenir.</p></div><div className="grid gap-5 lg:grid-cols-2">{adminSummaries.map((person) => <AdminPersonSummary key={person.id} person={person} tryRate={tryRate}/>)}</div></section>}
      <section className="mt-7 rounded-3xl border border-[var(--line)] bg-white p-6"><div className="flex items-center justify-between"><div><h2 className="font-semibold">Son bağışlar</h2><p className="mt-1 text-sm text-[var(--muted)]">{donorCount} bağışçı kaydı</p></div><ShieldCheck size={20} className="text-[var(--brand)]"/></div>
        <div className="mt-4 divide-y divide-[var(--line)]">{recent.length ? recent.map((donation) => <div key={donation.id} className="flex items-center justify-between gap-4 py-4"><div><p className="font-medium">{donation.donorName}</p><p className="mt-1 text-xs text-[var(--muted)]">{new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium" }).format(donation.createdAt)} · {statusLabel(donation.status)}</p></div><p className="shrink-0 font-semibold">{formatMoney(donation.amount, donation.currency)}</p></div>) : <p className="py-8 text-center text-sm text-[var(--muted)]">Henüz bağış kaydı yok.</p>}</div>
      </section>
    </div>
  </main>;
}

type AdminPersonDonation = { id: string; donorName: string; amount: Prisma.Decimal; amountUsd: Prisma.Decimal; currency: string; channel: string; status: string; createdAt: Date };
type AdminPersonSummaryData = { id: string; fullName: string; role: string; target: Prisma.Decimal; targetSource: string; donations: AdminPersonDonation[] };
function AdminPersonSummary({ person, tryRate }: { person: AdminPersonSummaryData; tryRate: Prisma.Decimal | null }) {
  const pledged = person.donations.filter((row) => row.status === "PLEDGED").reduce((sum, row) => sum.plus(row.amountUsd), new Prisma.Decimal(0));
  const reported = person.donations.filter((row) => row.status === "PAYMENT_REPORTED").reduce((sum, row) => sum.plus(row.amountUsd), new Prisma.Decimal(0));
  const verified = person.donations.filter((row) => row.status === "PAYMENT_VERIFIED").reduce((sum, row) => sum.plus(row.amountUsd), new Prisma.Decimal(0));
  const donorCount = new Set(person.donations.map((row) => row.donorName)).size;
  const percent = person.target.gt(0) ? Math.min(verified.div(person.target).mul(100).toNumber(), 100) : 0;
  const remaining = Prisma.Decimal.max(person.target.minus(verified), 0);
  const reportedAndVerified = verified.plus(reported);
  const reportedAndVerifiedPercent = person.target.gt(0) ? Math.min(reportedAndVerified.div(person.target).mul(100).toNumber(), 100) : 0;
  const reportedPercent = person.target.gt(0) ? Math.min(reported.div(person.target).mul(100).toNumber(), 100) : 0;
  const channelTotals = ["CASH", "ONLINE", "ASSOCIATION_BANK"].map((channel) => ({ channel, amount: person.donations.filter((row) => row.channel === channel && row.status !== "PLEDGED").reduce((sum, row) => sum.plus(row.amountUsd), new Prisma.Decimal(0)) })).filter((item) => item.amount.gt(0));
  return <article className="rounded-2xl border border-[var(--line)] bg-white p-4">
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <div><h3 className="font-semibold">{person.fullName}</h3><p className="mt-0.5 text-xs text-[var(--muted)]">{person.role === "SUPER_ADMIN" ? "Baş yönetici" : "Ekip üyesi"} · {donorCount} bağışçı · {person.donations.length} kayıt</p></div>
      <p className="text-right text-sm font-semibold">Doğrulandı {formatMoney(verified, "USD")} <span className="font-normal text-[var(--muted)]">/ {formatMoney(person.target, "USD")}</span>{tryRate && <span className="mt-0.5 block text-xs font-normal text-[var(--muted)]">≈ {formatMoney(verified.div(tryRate), "TRY")} / {formatMoney(person.target.div(tryRate), "TRY")} güncel</span>}</p>
    </div>
    <div className="mt-3 h-2 overflow-hidden rounded-full bg-[var(--brand-soft)]"><div className="h-full rounded-full bg-[var(--brand)]" style={{ width: `${percent}%` }}/></div>
    <div className="mt-2 flex items-center justify-between gap-3 text-xs"><span className="text-[var(--muted)]">Ödeme bildirildi dahil · {formatMoney(reportedAndVerified, "USD")} / {formatMoney(person.target, "USD")}{tryRate && <span className="mt-0.5 block">≈ {formatMoney(reportedAndVerified.div(tryRate), "TRY")} / {formatMoney(person.target.div(tryRate), "TRY")} güncel</span>}</span><span className="font-semibold text-sky-700">%{reportedAndVerifiedPercent.toFixed(1)}</span></div>
    <div className="mt-1 h-2 overflow-hidden rounded-full bg-sky-50"><div className="h-full rounded-full bg-sky-600" style={{ width: `${reportedAndVerifiedPercent}%` }}/></div>
    <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-[var(--muted)]"><span>Hedef gerçekleşmesi · bildirildi %{reportedPercent.toFixed(1)} · doğrulandı %{percent.toFixed(1)}</span><span>Kalan {formatMoney(remaining, "USD")}</span><span>Taahhüt: {formatMoney(pledged, "USD")}</span><span>Ödeme bildirildi: {formatMoney(reported, "USD")}</span><span>{person.targetSource}</span></div>
    {channelTotals.length > 0 && <p className="mt-2 text-xs text-[var(--muted)]">Ödeme kanalı · {channelTotals.map((item) => channelLabel(item.channel) + " " + formatMoney(item.amount, "USD")).join(" · ")}</p>}
    <details className="mt-2 border-t border-[var(--line)] pt-2">
      <summary className="cursor-pointer text-xs font-medium text-[var(--brand)]">Son bağışlar ({person.donations.length})</summary>
      <div className="mt-1 divide-y divide-[var(--line)]">{person.donations.slice(0, 3).map((donation) => <div key={donation.id} className="flex items-center justify-between gap-3 py-2 text-sm"><span><span className="font-medium">{donation.donorName}</span><span className="ml-2 text-xs text-[var(--muted)]">{statusLabel(donation.status)}</span></span><span className="shrink-0 font-semibold">{formatMoney(donation.amount, donation.currency)}</span></div>)}{person.donations.length === 0 && <p className="py-2 text-xs text-[var(--muted)]">Henüz bağış kaydı yok.</p>}</div>
    </details>
  </article>;
}

function Brand() { return <Link href="/" className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-2xl bg-[var(--brand-soft)] text-[var(--brand)]"><HandHeart size={21}/></span><span className="font-semibold">Hayır Takip</span></Link>; }
function Logout() { return <form action="/api/auth/logout" method="post"><button className="flex items-center gap-2 rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 text-sm font-medium"><LogOut size={16}/> Çıkış</button></form>; }
function channelLabel(channel: string) { return ({ CASH: "Elden / nakit", ONLINE: "Online", ASSOCIATION_BANK: "Dernek banka hesabı" } as Record<string, string>)[channel] ?? channel; }
function statusLabel(status: string) { return ({ PLEDGED: "Taahhüt edildi", PAYMENT_REPORTED: "Ödeme bildirildi", PAYMENT_VERIFIED: "Ödeme doğrulandı", CANCELLED: "İptal edildi" } as Record<string, string>)[status] ?? status; }
