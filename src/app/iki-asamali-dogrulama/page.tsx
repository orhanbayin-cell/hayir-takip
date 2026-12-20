import { redirect } from "next/navigation";
import Link from "next/link";
import { getSession } from "@/lib/auth/session";
import { TotpSetup } from "@/components/totp-setup";

export default async function TotpSetupPage() {
  const session = await getSession();
  if (!session) redirect("/giris");
  if (session.user.role !== "SUPER_ADMIN" || session.user.mustChangePassword) redirect("/panel");
  if (session.user.username === "yusuf.tunali" || session.user.totpEnabledAt) redirect("/panel");
  const isYusuf = session.user.username === "yusuf.tunali";
  return <main className="grid min-h-screen place-items-center px-5 py-10"><section className="w-full max-w-lg rounded-3xl border border-[var(--line)] bg-white p-8 shadow-sm">
    <p className="text-sm font-semibold text-[var(--brand)]">{isYusuf ? "İSTEĞE BAĞLI YÖNETİCİ GÜVENLİĞİ" : "ZORUNLU YÖNETİCİ GÜVENLİĞİ"}</p><h1 className="mt-3 text-2xl font-semibold">{isYusuf ? "Authenticator kurun (isteğe bağlı)" : "İki aşamalı doğrulamayı etkinleştirin"}</h1>
    <p className="mt-2 text-sm leading-6 text-[var(--muted)]">{isYusuf ? "Hesabınıza ek koruma eklemek isterseniz Authenticator uygulamasında Hayır Takip hesabı ekleyin. Kurulum yapmadan da panele geçebilirsiniz." : "Authenticator uygulamanızda Hayır Takip hesabı ekleyin. Kurulum anahtarını güvenli saklayın."}</p>
    <TotpSetup />
    {isYusuf && <Link href="/panel" className="mt-4 inline-flex rounded-xl border border-[var(--line)] px-4 py-3 text-sm font-semibold">Şimdilik geç</Link>}
  </section></main>;
}
