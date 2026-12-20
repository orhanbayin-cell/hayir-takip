"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Message = { id: string; senderId: string; senderName: string; body: string; createdAt: string };
type Thread = { id: string; type: "DIRECT" | "BROADCAST" | "FEEDBACK"; status: "OPEN" | "ANSWERED" | "CLOSED"; subject: string; participants: { id: string; fullName: string }[]; messages: Message[] };

export function ConversationThread({ id, mode }: { id: string; mode: "messages" | "feedback" }) {
  const [thread, setThread] = useState<Thread | null>(null);
  const [body, setBody] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function refresh() {
    const response = await fetch(`/api/conversations/${id}`, { cache: "no-store" });
    if (response.ok) setThread(await response.json());
    else setNotice("Bu konuşmayı görüntüleme yetkiniz yok.");
  }
  useEffect(() => {
    let active = true;
    fetch(`/api/conversations/${id}`, { cache: "no-store" })
      .then(async (response) => response.ok ? response.json() : null)
      .then((data) => {
        if (!active) return;
        if (data) setThread(data);
        else setNotice("Bu konuşmayı görüntüleme yetkiniz yok.");
      })
      .catch(() => { if (active) setNotice("Konuşma yüklenemedi. Tekrar deneyin."); });
    return () => { active = false; };
  }, [id]);

  async function reply(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setNotice("");
    const response = await fetch(`/api/conversations/${id}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ body }) });
    const result = await response.json().catch(() => ({}));
    setBusy(false);
    if (!response.ok) { setNotice(result.error ?? "Yanıt gönderilemedi."); return; }
    setBody("");
    await refresh();
  }

  const back = mode === "feedback" ? "/geri-bildirim" : "/mesajlar";
  if (!thread) return <main className="min-h-screen px-5 py-8 md:px-12"><div className="mx-auto max-w-3xl"><Link className="text-sm font-medium text-[var(--brand)]" href={back}>← Geri</Link><p className="mt-5 text-sm text-[var(--muted)]">{notice || "Konuşma yükleniyor…"}</p></div></main>;
  return <main className="min-h-screen px-5 py-8 md:px-12"><div className="mx-auto max-w-3xl">
    <Link className="text-sm font-medium text-[var(--brand)]" href={back}>← {mode === "feedback" ? "Geri bildirimlere dön" : "Mesajlara dön"}</Link>
    <section className="mt-5 rounded-3xl border border-[var(--line)] bg-white p-5 md:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-medium text-[var(--brand)]">{thread.type === "FEEDBACK" ? "Geri bildirim" : thread.type === "BROADCAST" ? "Toplu duyuru" : "Kişisel mesaj"}</p><h1 className="mt-1 text-2xl font-semibold">{thread.subject}</h1><p className="mt-1 text-sm text-[var(--muted)]">{thread.type === "FEEDBACK" ? feedbackStatus(thread.status) : thread.participants.map((person) => person.fullName).join(" · ")}</p></div></div>
      <div className="mt-5 space-y-3">{thread.messages.map((message) => <article key={message.id} className="rounded-2xl bg-[var(--background)] p-4"><div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-semibold">{message.senderName}</p><time className="text-xs text-[var(--muted)]">{new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium", timeStyle: "short" }).format(new Date(message.createdAt))}</time></div><p className="mt-2 whitespace-pre-wrap text-sm leading-6">{message.body}</p></article>)}</div>
      {thread.type !== "BROADCAST" && <form className="mt-5 border-t border-[var(--line)] pt-5" onSubmit={(event) => void reply(event)}><label className="block text-sm font-medium">Yanıt yaz<textarea required maxLength={4000} rows={4} value={body} onChange={(event) => setBody(event.target.value)} className={control}/></label>{notice && <p role="status" className="mt-3 rounded-xl bg-[var(--brand-soft)] p-3 text-sm text-[var(--brand)]">{notice}</p>}<button disabled={busy || !body.trim()} className="mt-3 rounded-xl bg-[var(--brand)] px-4 py-3 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Gönderiliyor…" : "Yanıtı gönder"}</button></form>}
      {thread.type === "BROADCAST" && <p className="mt-4 rounded-xl bg-[var(--background)] p-3 text-sm text-[var(--muted)]">Toplu duyuru. Yanıt vermek için gönderen yöneticiye kişisel mesaj yazın.</p>}
    </section>
  </div></main>;
}

function feedbackStatus(status: string) { return ({ OPEN: "Yanıt bekliyor", ANSWERED: "Yanıtlandı", CLOSED: "Kapalı" } as Record<string, string>)[status] ?? status; }
const control = "mt-2 w-full rounded-xl border border-[var(--line)] bg-white px-3.5 py-3 text-sm outline-none focus:border-[var(--brand)]";
