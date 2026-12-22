export type ParsedDonationText = {
  donorName: string;
  amount: string;
  channel: "CASH" | "ASSOCIATION_BANK" | "ONLINE" | "";
  itemName?: string;
  currency?: "TRY" | "USD" | "EUR";
  issue?: string;
};

const amountPattern = /(?<!\d)(?:\d{1,3}(?:[.\s]\d{3})+|\d+)(?:[,.]\d{1,2})?(?:\s*(₺|TL|TRY|USD|\$|EUR|€))?(?!\d)/giu;
const channelPattern = /(^|[^\p{L}])(dernek\s+banka\s+hesabı|dernek\s+hesabı|banka\s+hesabı|kredi\s+kartı|elden|nakit|sunrise|online|iban|kart)(?=$|[^\p{L}])/giu;

function normalizeAmount(raw: string): string {
  let value = raw.trim().replace(/[^0-9.,-]/g, "");
  if (!value || value.startsWith("-") || value.includes("-")) return "";
  if (value.includes(",")) value = value.replace(/\./g, "").replace(",", ".");
  else if ((value.match(/\./g) ?? []).length > 1) value = value.replace(/\./g, "");
  else if (/\.\d{3}$/.test(value)) value = value.replace(".", "");
  return /^\d{1,16}(?:\.\d{1,2})?$/.test(value) && Number(value) > 0 ? value : "";
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?\^\x24{}()|[\]\\]/g, "\\$&");
}

export function parseDonationTextLine(line: string, itemNames: readonly string[] = []): ParsedDonationText {
  const cleanLine = line.trim();
  if (!cleanLine) return { donorName: "", amount: "", channel: "", issue: "Satır boş." };

  const amountMatches = [...cleanLine.matchAll(amountPattern)];
  const channelMatches = [...cleanLine.matchAll(channelPattern)];
  const issues: string[] = [];
  if (amountMatches.length !== 1) issues.push(amountMatches.length === 0 ? "Tutar bulunamadı." : "Birden fazla tutar buldum; her bağışı ayrı satıra yazın.");
  if (channelMatches.length !== 1) issues.push(channelMatches.length === 0 ? "Ödeme yeri bulunamadı; Elden, Sunrise veya Online yazın." : "Birden fazla ödeme yeri buldum; tek birini bırakın.");

  const itemMatches = itemNames
    .map((name) => {
      const match = cleanLine.match(new RegExp("(^|[^\\\\p{L}])(" + escapeRegExp(name) + ")(?=$|[^\\\\p{L}])", "iu"));
      return match?.index === undefined ? null : { name, index: match.index + match[1].length, length: match[2].length };
    })
    .filter((match): match is { name: string; index: number; length: number } => match !== null);
  if (itemMatches.length > 1) issues.push("Birden fazla yardım kalemi buldum; amaç bilgisini tek bırakın.");

  const ranges: Array<{ start: number; end: number }> = [];
  const amountMatch = amountMatches[0];
  const amount = amountMatch ? normalizeAmount(amountMatch[0]) : "";
  let currency: ParsedDonationText["currency"];
  if (amountMatch?.index !== undefined) {
    ranges.push({ start: amountMatch.index, end: amountMatch.index + amountMatch[0].length });
    const suffix = amountMatch[1]?.toUpperCase();
    currency = suffix === "USD" || suffix === "$" ? "USD" : suffix === "EUR" || suffix === "€" ? "EUR" : suffix ? "TRY" : undefined;
  }

  const channelMatch = channelMatches[0];
  let channel: ParsedDonationText["channel"] = "";
  if (channelMatch?.index !== undefined) {
    const term = channelMatch[2].toLocaleLowerCase("tr-TR").replace(/\s+/g, " ");
    channel = /^(elden|nakit)$/.test(term) ? "CASH" : /^(online|kredi kartı|kart)$/.test(term) ? "ONLINE" : "ASSOCIATION_BANK";
    ranges.push({ start: channelMatch.index + channelMatch[1].length, end: channelMatch.index + channelMatch[1].length + channelMatch[2].length });
  }

  const itemMatch = itemMatches[0];
  if (itemMatch) ranges.push({ start: itemMatch.index, end: itemMatch.index + itemMatch.length });

  let donorName = cleanLine;
  for (const range of ranges.sort((a, b) => b.start - a.start)) {
    donorName = donorName.slice(0, range.start) + " " + donorName.slice(range.end);
  }
  donorName = donorName
    .replace(/(?:₺|TL|TRY|USD|\$|EUR|€)/giu, " ")
    .replace(/[|,;:—–-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!donorName) issues.push("Bağışçı adı bulunamadı.");
  if (amountMatch && !amount) issues.push("Tutar biçimi okunamadı.");

  return { donorName, amount, channel, itemName: itemMatch?.name, currency, issue: issues.length ? issues.join(" ") : undefined };
}
