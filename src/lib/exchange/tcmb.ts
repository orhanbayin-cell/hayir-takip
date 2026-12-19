import { Prisma } from "@prisma/client";

export type TcmbSnapshot = {
  sourceDate: string;
  usdTrySelling: string;
  eurTrySelling: string;
  usdPerUnit: { TRY: string; USD: string; EUR: string };
};

function valueInCurrency(xml: string, currencyCode: "USD" | "EUR"): Prisma.Decimal {
  const currency = xml.match(new RegExp(`<Currency\\b(?=[^>]*\\bCurrencyCode=["']${currencyCode}["'])[^>]*>([\\s\\S]*?)<\\/Currency>`));
  if (!currency) throw new Error(`TCMB XML içinde ${currencyCode} bulunamadı.`);
  const selling = currency[1].match(/<ForexSelling>\s*([0-9]+(?:\.[0-9]+)?)\s*<\/ForexSelling>/)?.[1];
  const unit = currency[1].match(/<Unit>\s*([0-9]+)\s*<\/Unit>/)?.[1];
  if (!selling || !unit) throw new Error(`TCMB ${currencyCode} satış kuru geçersiz.`);
  const rate = new Prisma.Decimal(selling);
  const unitValue = new Prisma.Decimal(unit);
  if (rate.lte(0) || unitValue.lte(0)) throw new Error(`TCMB ${currencyCode} satış kuru geçersiz.`);
  return rate.dividedBy(unitValue);
}

export function parseTcmbXml(xml: string): TcmbSnapshot {
  const dateText = xml.match(/<Tarih_Date\b[^>]*\bTarih="([0-9]{2})\.([0-9]{2})\.([0-9]{4})"/)?.slice(1);
  if (!dateText) throw new Error("TCMB XML yayın tarihi bulunamadı.");
  const [day, month, year] = dateText;
  const sourceDate = `${year}-${month}-${day}`;
  const parsedDate = new Date(`${sourceDate}T00:00:00.000Z`);
  if (!Number.isFinite(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== sourceDate) throw new Error("TCMB XML yayın tarihi geçersiz.");
  const usdTrySelling = valueInCurrency(xml, "USD");
  const eurTrySelling = valueInCurrency(xml, "EUR");

  return {
    sourceDate,
    usdTrySelling: usdTrySelling.toFixed(8),
    eurTrySelling: eurTrySelling.toFixed(8),
    usdPerUnit: {
      TRY: new Prisma.Decimal(1).dividedBy(usdTrySelling).toDecimalPlaces(8, Prisma.Decimal.ROUND_HALF_UP).toFixed(8),
      USD: "1.00000000",
      EUR: eurTrySelling.dividedBy(usdTrySelling).toDecimalPlaces(8, Prisma.Decimal.ROUND_HALF_UP).toFixed(8)
    }
  };
}

export async function fetchTcmbSnapshot(): Promise<TcmbSnapshot> {
  const response = await fetch("https://www.tcmb.gov.tr/kurlar/today.xml", {
    headers: { accept: "application/xml, text/xml" },
    cache: "no-store",
    signal: AbortSignal.timeout(10_000)
  });
  if (!response.ok) throw new Error(`TCMB kur servisi HTTP ${response.status} yanıtı verdi.`);
  return parseTcmbXml(await response.text());
}
