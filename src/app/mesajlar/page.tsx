import { redirect } from "next/navigation";
import { apiUser } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { ConversationInbox } from "@/components/conversation-inbox";

export default async function MessagesPage() {
  const user = await apiUser();
  if (!user) redirect("/giris");
  const recipients = await db.user.findMany({ where: { isActive: true, id: { not: user.id } }, select: { id: true, fullName: true }, orderBy: { fullName: "asc" } });
  return <main className="min-h-screen px-5 py-8 md:px-12"><div className="mx-auto max-w-6xl"><a className="text-sm font-medium text-[var(--brand)]" href="/panel">← Panele dön</a><h1 className="mt-5 text-3xl font-semibold">Mesajlar</h1><p className="mt-2 text-sm text-[var(--muted)]">Ekip içinde özel mesajlaşın. Yönetici rollerinden tüm ekibe duyuru gönderilebilir.</p><ConversationInbox mode="messages" recipients={recipients} canBroadcast={user.role === "SUPER_ADMIN" || user.role === "USER_ADMIN"} currentUserId={user.id}/></div></main>;
}
