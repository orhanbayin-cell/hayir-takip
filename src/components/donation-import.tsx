"use client";

import { useMemo, useState } from "react";
import { parseDonationTextLine } from "@/lib/donation-text-parser";

type Campaign = { id: string; name: string; items: string[] };
type ImportRow = { donorName: string; amount: string; channel: string; itemName?: string; line: number; issue?: string };

export function DonationImport({ campaigns }: { campaigns: Campaign[] }) {
  const [campaignId, setCampaignId] = useState(campaigns[0]?.id ?? "");
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [inputMode, setInputMode] = useState<"table" | "free">("table");
  const [freeText, setFreeText] = useState("");
  const [donationDate, setDonationDate] = useState(new Date().toISOString().slice(0, 10));
  const [currency, setCurrency] = useState("TRY");
  const [status, setStatus] = useState("PAYMENT_REPORTED");
  const [message, setMessage] = useState("");
  const [messageIsError, setMessageIsError] = useState(false);
  const [busy, setBusy] = useState(false);
  const validRows = useMemo(() => rows.filter((row) => !row.issue), [rows]);

  async function loadFile(file?: File) {
    if (!file) return;
    setRows([]);
    setMessage("");
    setMessageIsError(false);
    if (!/\.(csv|tsv|txt)$/i.test(file.name)) {
      setMessageIsError(true);
      setMessage("Bu dosya türünü okuyamıyorum. Excel’de CSV UTF-8 olarak kaydedin veya tabloyu aşağıya yapıştırın.");
      return;
    }
    const parsed = parseSheet(await file.text());
    setRows(parsed);
    setMessageIsError(parsed.length === 0);
    setMessage(parsed.length ? "" : "Dosyada okunabilir bağış satırı bulamadım. İlk satırda İsim ve Tutar sütunlarını bulundurun; ödeme yeri sütununu da Elden, Sunrise veya Online yazın.");
  }

  function loadText(text: string) {
    setFreeText(text);
    if (inputMode === "free") {
      const itemNames = campaigns.find((item) => item.id === campaignId)?.items ?? [];
      const parsed = text.split(/\r?\n/).map((line, index) => {
        const result = parseDonationTextLine(line, itemNames);
        return { donorName: result.donorName, amount: result.amount, channel: result.channel, itemName: result.itemName, line: index + 1, issue: result.issue };
      }).filter((row) => row.donorName || row.amount || row.issue);
      setRows(parsed);
      setMessageIsError(Boolean(text.trim() && parsed.length === 0));
      setMessage(text.trim() && parsed.length === 0 ? "Okunabilir satır bulamadım. Örnekteki sırayı izleyin: bağışçı, tutar, ödeme yeri." : "");
      return;
    }
    const parsed = parseSheet(text);
    setRows(parsed);
    setMessageIsError(Boolean(text.trim() && !parsed.length));
    setMessage(text.trim() && !parsed.length ? "Tabloda okunabilir bağış satırı bulamadım. İlk satırda İsim ve Tutar sütunlarını bulundurun." : "");
  }

  async function submit() {
    if (!campaignId || validRows.length === 0 || validRows.length !== rows.length) return;
    setBusy(true);
    setMessage("");
    setMessageIsError(false);
    const response = await fetch("/api/donations/import", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ campaignId, donationDate, currency, status, rows: validRows.map(({ donorName, amount, channel, itemName }) => ({ donorName, amount, channel, itemName })) })
    });
    const result = await response.json().catch(() => ({}));
    setBusy(false);
    if (!response.ok) { setMessageIsError(true); setMessage(result.error ?? "Yükleme tamamlanamadı."); setBusy(false); return; }
    setMessageIsError(false);
    setMessage(`${result.imported} bağış kaydedildi.${result.possibleDuplicateCount ? ` ${result.possibleDuplicateCount} satır benzer kayıt uyarısı aldı; kontrol edin.` : ""}`);
    setRows([]);
  }

  return <section className="mt-7 space-y-5 rounded-3xl border border-[var(--line)] bg-white p-5 md:p-8">
    <div><p className="text-sm font-medium text-[var(--brand)]">Hazır Excel listesi</p><h2 className="mt-1 text-xl font-semibold">Bağışları toplu içe aktar</h2><p className="mt-2 text-sm leading-6 text-[var(--muted)]">Excel dosyasını CSV UTF-8 olarak kaydedip seçin veya hücreleri kopyalayıp yapıştırın. Sıra No, İsim, Ödeme Yeri, Amaç ve Tutar sütunları tanınır. Para birimi, tarih ve durum bu yüklemedeki bütün satırlara uygulanır.</p></div>
    <div className="grid gap-4 sm:grid-cols-2">
      <label className="text-sm font-medium">Kampanya<select className={control} value={campaignId} onChange={(event) => setCampaignId(event.target.value)}>{campaigns.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      <label className="text-sm font-medium">Bağış tarihi<input className={control} type="date" value={donationDate} onChange={(event) => setDonationDate(event.target.value)}/></label>
      <label className="text-sm font-medium">Para birimi<select className={control} value={currency} onChange={(event) => setCurrency(event.target.value)}><option value="TRY">TRY</option><option value="USD">USD</option><option value="EUR">EUR</option></select></label>
      <label className="text-sm font-medium">Durum<select className={control} value={status} onChange={(event) => setStatus(event.target.value)}><option value="PAYMENT_REPORTED">Ödeme bildirildi</option><option value="PLEDGED">Taahhüt edildi</option></select></label>
    </div>
    <label className="block text-sm font-medium">Excel’den CSV / TSV dosyası<input type="file" accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values" className="mt-2 block w-full rounded-xl border border-[var(--line)] bg-white p-3 text-sm" onChange={(event) => void loadFile(event.target.files?.[0])}/></label>
    <p className="text-xs text-[var(--muted)]">Dosya seçince ön izleme otomatik açılır. Excel’de “Sıra No, İsim, Ödeme Yeri, Amaç, Tutar” sütunlarını kullanın.</p>
    <div><p className="text-sm font-medium">Listeyi buraya yapıştırın veya serbest metin girin</p><div className="mt-2 flex flex-wrap gap-2"><button type="button" onClick={() => { setInputMode("table"); setRows([]); setFreeText(""); setMessage(""); }} className={inputMode === "table" ? "rounded-lg bg-[var(--brand)] px-3 py-2 text-sm font-semibold text-white" : "rounded-lg border border-[var(--line)] px-3 py-2 text-sm"}>Excel tablosu</button><button type="button" onClick={() => { setInputMode("free"); setRows([]); setFreeText(""); setMessage(""); }} className={inputMode === "free" ? "rounded-lg bg-[var(--brand)] px-3 py-2 text-sm font-semibold text-white" : "rounded-lg border border-[var(--line)] px-3 py-2 text-sm"}>Serbest metin</button></div><p className="mt-2 text-xs text-[var(--muted)]">{inputMode === "free" ? "Her bağışı ayrı satıra yazın. Örnek: Süleyman Atay · 1.000 TL · Elden. Ödeme yerini ve tutarı yazmayı unutmayın." : "Excel’den kopyaladığınız sütunları yapıştırın."}</p><textarea rows={5} value={freeText} className={control + " mt-2 font-mono text-xs"} placeholder={inputMode === "free" ? "Süleyman Atay · 1.000 TL · Elden\nAyşe Örnek · 500 TL · Sunrise" : "Sıra No\tİsim\tÖdeme Yeri\tAmaç\tTutar\n1\tAyşe Örnek\tElden\t\t1000"} onChange={(event) => loadText(event.target.value)}/></div>
    {rows.length > 0 && <div className="overflow-x-auto rounded-2xl border border-[var(--line)]"><div className="p-3 text-sm font-semibold">Ön izleme: {rows.length} satır · {validRows.length} uygun</div><table className="w-full min-w-[620px] text-left text-sm"><thead className="bg-[var(--background)]"><tr><th className="p-3">Satır</th><th className="p-3">Bağışçı</th><th className="p-3">Ödeme yeri</th><th className="p-3">Amaç</th><th className="p-3 text-right">Tutar ({currency})</th><th className="p-3">Kontrol</th></tr></thead><tbody className="divide-y divide-[var(--line)]">{rows.slice(0, 20).map((row, index) => <tr key={index}><td className="p-3">{row.line}</td><td className="p-3">{row.donorName || "—"}</td><td className="p-3">{row.channel === "CASH" ? "Elden" : row.channel === "ASSOCIATION_BANK" ? "Sunrise / dernek hesabı" : row.channel === "ONLINE" ? "Online" : "Tanımlanamadı"}</td><td className="p-3">{row.itemName || "Genel bağış"}</td><td className="p-3 text-right">{row.amount || "—"}</td><td className={row.issue ? "p-3 text-red-700" : "p-3 text-[var(--brand)]"}>{row.issue ?? "Hazır"}</td></tr>)}</tbody></table>{rows.length > 20 && <p className="p-3 text-xs text-[var(--muted)]">İlk 20 satır gösteriliyor; {rows.length} satırın tamamı içe aktarılacak.</p>}</div>}
    <div className="rounded-2xl bg-[var(--background)] p-4 text-sm leading-6 text-[var(--muted)]"><strong className="text-[var(--foreground)]">Ödeme yeri eşlemesi:</strong> “Elden” nakit; “Sunrise” dernek banka hesabı; “Online” online ödeme olarak kaydedilir. Amaç hücresi boşsa Genel bağış sayılır. Doluysa kampanyadaki yardım kalemiyle aynı yazılmalıdır. İçe aktarılan kayıtlar seçilen duruma göre eklenir; ödeme doğrulamasını yönetici ayrıca yapar.</div>
    {message && <p role="status" className={messageIsError ? "rounded-xl bg-red-50 p-3 text-sm text-red-700" : "rounded-xl bg-[var(--brand-soft)] p-3 text-sm text-[var(--brand)]"}>{message}</p>}
    <button type="button" disabled={busy || validRows.length === 0 || validRows.length !== rows.length} onClick={() => void submit()} className="w-full rounded-xl bg-[var(--brand)] px-4 py-3 font-semibold text-white disabled:opacity-50">{busy ? "Yükleniyor…" : rows.length === 0 ? "Önce dosya seçin veya tabloyu yapıştırın" : validRows.length !== rows.length ? `${rows.length - validRows.length} satırı düzeltin` : `${validRows.length} bağışı içe aktar`}</button>
  </section>;
}

function parseSheet(text: string): ImportRow[] {
  const source = text.replace(/^\uFEFF/, "");
  const candidates = ["\t", ";", ","].map((delimiter) => {
    const table = parseDelimited(source, delimiter).filter((row) => row.some((cell) => cell.trim() !== ""));
    let score = 0;
    for (const row of table.slice(0, 5)) {
      const lower = row.map((cell) => cell.trim().toLocaleLowerCase("tr-TR").replace(/\s+/g, " "));
      if (lower.some((cell) => /^(isim|ad soyad|bağışçı|donor|name)$/.test(cell))) score += 2;
      if (lower.some((cell) => /^(tutar|toplam tutar|miktar|amount)(\s*(try|tl|usd|eur))?$/.test(cell))) score += 2;
      if (lower.some((cell) => /^(ödeme yeri|ödeme kanalı|kanal|payment place)$/.test(cell))) score += 1;
      if (lower.some((cell) => /^(amaç|yardım kalemi|kalem|purpose)$/.test(cell))) score += 1;
    }
    return { table, score };
  });
  const { table } = candidates.reduce((best, candidate) =>
    candidate.score > best.score || (candidate.score === best.score && candidate.table[0]?.length > best.table[0]?.length) ? candidate : best
  );
  if (!table.length) return [];
  let headerRow = -1;
  let nameIndex = 1, channelIndex = 2, purposeIndex = 3, amountIndex = 4;
  for (let i = 0; i < Math.min(table.length, 5); i++) {
    const lower = table[i].map((cell) => cell.trim().toLocaleLowerCase("tr-TR").replace(/\s+/g, " "));
    const candidateName = lower.findIndex((cell) => /^(isim|ad soyad|bağışçı|donor|name)$/.test(cell));
    const candidateAmount = lower.findIndex((cell) => /^(tutar|toplam tutar|miktar|amount)(\s*(try|tl|usd|eur))?$/.test(cell));
    const candidateChannel = lower.findIndex((cell) => /^(ödeme yeri|ödeme kanalı|kanal|payment place)$/.test(cell));
    const candidatePurpose = lower.findIndex((cell) => /^(amaç|yardım kalemi|kalem|purpose)$/.test(cell));
    const candidateSequence = lower.findIndex((cell) => /^(sıra no|sira no|sıra|sira|row no|row)$/.test(cell));
    if (candidateName >= 0 && (candidateAmount >= 0 || candidateChannel >= 0 || candidatePurpose >= 0 || candidateSequence >= 0)) {
      headerRow = i;
      nameIndex = candidateName;
      if (candidateAmount >= 0) amountIndex = candidateAmount;
      else {
        const usedColumns = new Set([candidateName, candidateChannel, candidatePurpose, candidateSequence].filter((index) => index >= 0));
        const amountCandidates = lower.map((_, index) => index).filter((index) => !usedColumns.has(index));
        if (amountCandidates.length > 0) amountIndex = amountCandidates[amountCandidates.length - 1];
      }
      if (candidateChannel >= 0) channelIndex = candidateChannel;
      if (candidatePurpose >= 0) purposeIndex = candidatePurpose;
      break;
    }
  }
  return table.slice(headerRow + 1).map((cells, offset) => {
    const donorName = cells[nameIndex]?.trim() ?? "";
    const rawChannel = cells[channelIndex]?.trim() ?? "";
    const itemName = cells[purposeIndex]?.trim() ?? "";
    const amount = normalizeAmount(cells[amountIndex] ?? "");
    const channelText = rawChannel.toLocaleLowerCase("tr-TR");
    const channel = channelText.includes("elden") || channelText.includes("nakit") ? "CASH" : channelText.includes("sunrise") || channelText.includes("banka") ? "ASSOCIATION_BANK" : channelText.includes("online") ? "ONLINE" : "";
    const issue = !donorName || donorName.length < 2 ? "İsim eksik" : !amount ? "Tutar eksik veya hatalı" : !channel ? "Ödeme yeri tanınmadı" : undefined;
    return { donorName, amount, channel, itemName: itemName || undefined, line: headerRow + offset + 2, issue };
  }).filter((row) => row.donorName || row.amount);
}

function normalizeAmount(raw: string): string {
  let value = raw.trim().replace(/[^0-9.,-]/g, "");
  if (!value || value.startsWith("-") || value.includes("-")) return "";
  if (value.includes(",")) value = value.replace(/\./g, "").replace(",", ".");
  else if ((value.match(/\./g) ?? []).length > 1) value = value.replace(/\./g, "");
  else if (/\.\d{3}$/.test(value)) value = value.replace(".", "");
  return /^\d{1,16}(?:\.\d{1,2})?$/.test(value) && Number(value) > 0 ? value : "";
}

function parseDelimited(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  const source = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (char === '"') {
      if (quoted && source[i + 1] === '"') { cell += '"'; i++; }
      else quoted = !quoted;
    } else if (char === delimiter && !quoted) { row.push(cell); cell = ""; }
    else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && source[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += char;
  }
  row.push(cell); rows.push(row);
  return rows;
}

const control = "mt-2 w-full rounded-xl border border-[var(--line)] bg-white px-3.5 py-3 text-sm outline-none focus:border-[var(--brand)]";
