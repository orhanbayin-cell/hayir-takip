"use client";

import { useState } from "react";

type User = { id: string; fullName: string; username: string; phone: string | null; role: string; isActive: boolean };
const control = "w-full rounded-xl border border-[var(--line)] bg-white px-3.5 py-3 text-sm";
const button = "rounded-xl bg-[var(--brand)] px-4 py-3 text-sm font-semibold text-white disabled:opacity-50";

export function UserManager({ users: initialUsers }: { users: User[] }) {
  const [users, setUsers] = useState(initialUsers);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [temporaryPassword, setTemporaryPassword] = useState("");

  async function send(url: string, method: string, body: unknown) {
    setBusy(true); setNotice(""); setTemporaryPassword("");
    try {
      const response = await fetch(url, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) { setNotice(result.error ?? "İşlem tamamlanamadı."); return null; }
      return result;
    } catch { setNotice("Bağlantı kurulamadı. Yeniden deneyin."); return null; }
    finally { setBusy(false); }
  }

  async function createUser(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form).entries());
    const result = await send("/api/admin/users", "POST", values);
    if (!result) return;
    setTemporaryPassword(result.temporaryPassword);
    setNotice("Hesap açıldı. Kullanıcı adı ve geçici şifreyi bu kişiye güvenli şekilde iletin.");
    form.reset();
    setUsers((current) => [{ ...result.user, phone: String(values.phone ?? "") || null, isActive: true }, ...current]);
  }

  async function editUser(event: React.FormEvent<HTMLFormElement>, id: string) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget).entries());
    const result = await send(`/api/admin/users/${id}`, "PATCH", { ...values, role: "COLLECTOR" });
    if (result) setUsers((current) => current.map((user) => user.id === id ? { ...user, ...result.user } : user));
  }

  async function userAction(id: string, action: "activate" | "deactivate" | "reset_password" | "assign_active_campaigns") {
    const result = await send(`/api/admin/users/${id}`, "POST", { action });
    if (!result) return;
    if (result.assignedCount !== undefined) { setNotice(result.assignedCount ? "Hesap aktif kampanyaya eklendi." : "Hesap zaten aktif kampanyaya atanmış veya aktif kampanya yok."); }
    else if (result.temporaryPassword) {
      setTemporaryPassword(result.temporaryPassword);
      setNotice("Geçici şifre oluşturuldu. Kullanıcıya güvenli şekilde iletin; ilk girişte değiştirmesi gerekecek.");
    } else {
      setUsers((current) => current.map((user) => user.id === id ? { ...user, isActive: result.isActive } : user));
      setNotice("Hesap durumu güncellendi.");
    }
  }

  return <div className="mt-6 space-y-6">
    {notice && <div role="status" className="rounded-xl bg-[var(--brand-soft)] p-4 text-sm text-[var(--brand)]">{notice}{temporaryPassword && <p className="mt-2 select-all break-all font-mono font-semibold text-[var(--foreground)]">{temporaryPassword}</p>}</div>}
    <section className="rounded-3xl border border-[var(--line)] bg-white p-5 md:p-7">
      <h2 className="text-lg font-semibold">Yeni ekip hesabı</h2>
      <form onSubmit={createUser} className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-sm">Adı soyadı<input name="fullName" required minLength={3} className={control} autoComplete="name"/></label>
        <label className="text-sm">Kullanıcı adı<input name="username" required minLength={3} className={control} autoComplete="off"/></label>
        <label className="text-sm">Telefon (isteğe bağlı)<input name="phone" className={control} autoComplete="tel"/></label>
        <div className="flex items-end"><button disabled={busy} className={button}>Hesap oluştur</button></div>
      </form>
      <p className="mt-3 text-xs text-[var(--muted)]">Yeni kullanıcı aktif kampanyaya otomatik atanır. Geçici şifre oluşturulup yalnızca bu ekranda gösterilir; kullanıcıya güvenli yoldan iletin.</p>
    </section>
    <section className="rounded-3xl border border-[var(--line)] bg-white p-5 md:p-7">
      <h2 className="text-lg font-semibold">Mevcut ekip hesapları <span className="text-sm font-normal text-[var(--muted)]">({users.length})</span></h2>
      {users.length ? <div className="mt-3 divide-y divide-[var(--line)]">{users.map((user) => <article key={user.id} className="py-4">
        <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="font-medium">{user.fullName}</p><p className="mt-1 text-xs text-[var(--muted)]">@{user.username} · {user.isActive ? "Aktif" : "Pasif"}{user.phone ? ` · ${user.phone}` : ""}</p></div>
        <div className="flex flex-wrap gap-2"><button type="button" disabled={busy} onClick={() => userAction(user.id, user.isActive ? "deactivate" : "activate")} className="rounded-lg border border-[var(--line)] px-3 py-2 text-xs">{user.isActive ? "Hesabı durdur" : "Yeniden aç"}</button><button type="button" disabled={busy} onClick={() => userAction(user.id, "reset_password")} className="rounded-lg border border-[var(--line)] px-3 py-2 text-xs">Geçici şifre oluştur</button><button type="button" disabled={busy} onClick={() => userAction(user.id, "assign_active_campaigns")} className="rounded-lg border border-[var(--line)] px-3 py-2 text-xs">Aktif kampanyaya ata</button></div></div>
        <details className="mt-3"><summary className="cursor-pointer text-xs font-medium text-[var(--brand)]">Bilgileri düzenle</summary><form onSubmit={(event) => editUser(event, user.id)} className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="text-sm">Adı soyadı<input name="fullName" defaultValue={user.fullName} required minLength={3} className={control}/></label>
          <label className="text-sm">Kullanıcı adı<input name="username" defaultValue={user.username} required minLength={3} className={control}/></label>
          <label className="text-sm">Telefon<input name="phone" defaultValue={user.phone ?? ""} className={control}/></label>
          <div className="flex items-end"><button disabled={busy} className={button}>Değişiklikleri kaydet</button></div>
        </form></details>
      </article>)}</div> : <p className="mt-4 rounded-xl bg-[var(--background)] p-4 text-sm text-[var(--muted)]">Henüz ekip hesabı açılmamış.</p>}
    </section>
  </div>;
}
