"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Recipient = { id: string; fullName: string };
type Summary = {
  id: string;
  type: "DIRECT" | "BROADCAST" | "FEEDBACK";
  status: "OPEN" | "ANSWERED" | "CLOSED";
  subject: string;
  updatedAt: string;
  participants: Recipient[];
  latest: { senderId: string; body: string; createdAt: string } | null;
  unread: boolean;
};

export function ConversationInbox({ mode, recipients, canBroadcast, currentUserId }: {
  mode: "messages" | "feedback";
  recipients: Recipient[];
  canBroadcast: boolean;
  currentUserId: string;
}) {
  const [threads, setThreads] = useState<Summary[]>([]);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [recipientId, setRecipientId] = useState(recipients[0]?.id ?? "");
  const [kind, setKind] = useState<"DIRECT" | "BROADCAST">("DIRECT");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function refresh() {
    const response = await fetch("/api/conversations", { cache: "no-store" });
    if (response.ok) setThreads(await response.json());
  }
  useEffect(() => {
    let active = true;
    fetch("/api/conversations", { cache: "no-store" })
      .then(async (response) => response.ok ? response.json() : null)
      .then((data) => { if (active && data) setThreads(data); })
      .catch(() => undefined);
    return () => { active = false; };
  }, []);

  async function create(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setNotice("");
    const response = await fetch("/api/conversations", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ type: mode === "feedback" ? "FEEDBACK" : kind, subject, body, ...(mode === "messages" && kind === "DIRECT" ? { recipientId } : {}) })
    });
    const result = await response.json().catch(() => ({}));
    setBusy(false);
    if (!response.ok) { setNotice(result.error ?? "Gönderilemedi. Tekrar deneyin."); return; }
    window.location.href = mode === "feedback" ? `/geri-bildirim/${result.id}` : `/mesajlar/${result.id}`;
  }

  const visible = threads.filter((thread) => mode === "feedback" ? thread.type === "FEEDBACK" : thread.type !== "FEEDBACK");
  return <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(320px,.9fr)]">
    <section className="rounded-2xl border border-[var(--line)] bg-white p-5">
      <h2 className="font-semibold">{mode === "feedback" ? "Gönderdiğim geri bildirimler" : "Gelen ve gönderilen mesajlar"}</h2>
      <div className="mt-3 divide-y divide-[var(--line)]">
        {visible.map((thread) => {
          const otherNames = thread.type === "BROADCAST" ? "Tüm ekip" : thread.participants.filter((participant) => participant.id !== currentUserId).map((participant) => participant.fullName).join(", ");
          const href = mode === "feedback" ? `/geri-bildirim/${thread.id}` : `/mesajlar/${thread.id}`;
          return <Link key={thread.id} href={href} className="block rounded-xl px-2 py-3 hover:bg-[var(--background)]">
            <div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="truncate font-medium">{thread.subject}</p><p className="mt-0.5 truncate text-xs text-[var(--muted)]">{thread.type === "FEEDBACK" ? "Geri bildirim" : otherNames || "Kişisel mesaj"}{thread.latest ? ` · ${thread.latest.body}` : ""}</p></div><div className="shrink-0 text-right">{thread.unread && <span className="mb-1 block rounded-full bg-[var(--brand-soft)] px-2 py-0.5 text-xs font-semibold text-[var(--brand)]">Yeni</span>}<span className="text-xs text-[var(--muted)]">{thread.type === "FEEDBACK" ? feedbackStatus(thread.status) : thread.type === "BROADCAST" ? "Toplu" : "Mesaj"}</span></div></div>
          </Link>;
        })}
        {visible.length === 0 && <p className="py-8 text-center text-sm text-[var(--muted)]">{mode === "feedback" ? "Henüz geri bildirim yok." : "Henüz mesaj yok."}</p>}
      </div>
    </section>
    <section className="rounded-2xl border border-[var(--line)] bg-white p-5">
      <h2 className="font-semibold">{mode === "feedback" ? "Geri bildirim gönder" : "Yeni mesaj"}</h2>
      <p className="mt-1 text-sm text-[var(--muted)]">{mode === "feedback" ? "Mesajınız yönetici ekibine iletilir. Yanıtı bu sayfada görebilirsiniz." : "Ekip arkadaşınıza özel mesaj gönderin; yönetici rolündeyseniz tüm ekibe duyuru da gönderebilirsiniz."}</p>
      <form className="mt-4 space-y-3" onSubmit={(event) => void create(event)}>
        {mode === "messages" && canBroadcast && <label className="block text-sm font-medium">Gönderim şekli<select value={kind} onChange={(event) => setKind(event.target.value as "DIRECT" | "BROADCAST")} className={control}><option value="DIRECT">Bir kişiye</option><option value="BROADCAST">Tüm aktif ekibe</option></select></label>}
        {mode === "messages" && kind === "DIRECT" && <label className="block text-sm font-medium">Alıcı<select required value={recipientId} onChange={(event) => setRecipientId(event.target.value)} className={control}><option value="">Kişi seçin</option>{recipients.map((recipient) => <option key={recipient.id} value={recipient.id}>{recipient.fullName}</option>)}</select></label>}
        <label className="block text-sm font-medium">Konu<input required minLength={2} maxLength={160} value={subject} onChange={(event) => setSubject(event.target.value)} className={control}/></label>
        <label className="block text-sm font-medium">Mesaj<textarea required minLength={2} maxLength={4000} rows={5} value={body} onChange={(event) => setBody(event.target.value)} className={control}/></label>
        {notice && <p role="status" className="rounded-xl bg-[var(--brand-soft)] p-3 text-sm text-[var(--brand)]">{notice}</p>}
        <button disabled={busy || (mode === "messages" && kind === "DIRECT" && !recipientId)} className="w-full rounded-xl bg-[var(--brand)] px-4 py-3 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Gönderiliyor…" : mode === "feedback" ? "Geri bildirimi gönder" : kind === "BROADCAST" ? "Tüm ekibe gönder" : "Mesajı gönder"}</button>
      </form>
    </section>
  </div>;
}

function feedbackStatus(status: string) { return ({ OPEN: "Yanıt bekliyor", ANSWERED: "Yanıtlandı", CLOSED: "Kapalı" } as Record<string, string>)[status] ?? status; }
const control = "mt-1.5 w-full rounded-xl border border-[var(--line)] bg-white px-3.5 py-3 text-sm outline-none focus:border-[var(--brand)]";
