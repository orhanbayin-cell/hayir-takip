import { redirect } from "next/navigation";
import Link from "next/link";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { UserManager } from "@/components/user-manager";

export default async function TeamUsersPage() {
  const session = await requireUser();
  if (session.user.role !== "USER_ADMIN") redirect("/panel");
  const users = await db.user.findMany({
    where: { role: "COLLECTOR" },
    select: { id: true, fullName: true, username: true, phone: true, role: true, isActive: true },
    orderBy: { fullName: "asc" }
  });
  return <main className="min-h-screen px-5 py-8 md:px-12"><div className="mx-auto max-w-4xl">
    <header className="flex items-center justify-between"><div className="flex items-center gap-3"><Link href="/" className="font-semibold">Hayır Takip</Link><Link href="/panel" className="rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 text-sm font-medium">Panele dön</Link></div><form action="/api/auth/logout" method="post"><button className="rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 text-sm font-medium">Çıkış</button></form></header>
    <div className="mt-10"><p className="text-sm font-medium text-[var(--brand)]">Ekip yönetimi</p><h1 className="mt-2 text-3xl font-semibold">Ekip hesapları</h1><p className="mt-2 text-sm text-[var(--muted)]">Ekip üyesi hesabı açabilir, bilgilerini güncelleyebilir, hesabı durdurabilir veya geçici şifre oluşturabilirsiniz.</p>
    <div className="mt-6 rounded-2xl bg-[var(--brand-soft)] p-4 text-sm text-[var(--brand)]">Bu hesap ekip üyelerini yönetir; bağış ekleyebilir ve yalnızca kendi kaydettiği bağışları görür. Diğer ekip üyelerinin bağış ve bağışçı bilgileri gizlidir.</div>
    <UserManager users={users}/>
    </div>
  </div></main>;
}
