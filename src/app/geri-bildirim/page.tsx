import { redirect } from "next/navigation";
import { apiUser } from "@/lib/auth/guards";
import { ConversationInbox } from "@/components/conversation-inbox";

export default async function FeedbackPage() {
  const user = await apiUser();
  if (!user) redirect("/giris");
  return <main className="min-h-screen px-5 py-8 md:px-12"><div className="mx-auto max-w-6xl"><a className="text-sm font-medium text-[var(--brand)]" href="/panel">← Panele dön</a><h1 className="mt-5 text-3xl font-semibold">Geri bildirim</h1><p className="mt-2 text-sm text-[var(--muted)]">{user.role === "SUPER_ADMIN" || user.role === "USER_ADMIN" ? "Kullanıcıların geri bildirimlerini inceleyip buradan yanıtlayın." : "Sorun, öneri veya kullanım sorunuzu yöneticilere iletin."}</p><ConversationInbox mode="feedback" recipients={[]} canBroadcast={false} currentUserId={user.id}/></div></main>;
}
