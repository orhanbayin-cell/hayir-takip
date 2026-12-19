import { describe, expect, it } from "vitest";
import { parseTcmbXml } from "../src/lib/exchange/tcmb";

const bulletin = `<?xml version="1.0" encoding="UTF-8"?>
<Tarih_Date Tarih="18.12.2026" Date="12/18/2026" Bulten_No="2026/239">
  <Currency CrossOrder="0" Kod="USD" CurrencyCode="USD">
    <Unit>1</Unit><ForexBuying>50.0000</ForexBuying><ForexSelling>50.0000</ForexSelling>
  </Currency>
  <Currency CrossOrder="3" Kod="EUR" CurrencyCode="EUR">
    <Unit>1</Unit><ForexBuying>55.0000</ForexBuying><ForexSelling>55.0000</ForexSelling>
  </Currency>
</Tarih_Date>`;

describe("TCMB XML kur işleme", () => {
  it("yayın tarihini ve döviz satış kurlarını USD dönüşümüne çevirir", () => {
    expect(parseTcmbXml(bulletin)).toEqual({
      sourceDate: "2026-12-18",
      usdTrySelling: "50.00000000",
      eurTrySelling: "55.00000000",
      usdPerUnit: { TRY: "0.02000000", USD: "1.00000000", EUR: "1.10000000" }
    });
  });

  it("USD veya EUR satış kuru yoksa tahmin yürütmeden hata verir", () => {
    expect(() => parseTcmbXml(bulletin.replace(/<Currency[^>]*CurrencyCode="EUR"[\s\S]*?<\/Currency>/, ""))).toThrow("EUR bulunamadı");
  });

  it("tarih bilgisi eksik bozuk XML'i reddeder", () => {
    expect(() => parseTcmbXml("<Tarih_Date><Currency /></Tarih_Date>")).toThrow("yayın tarihi bulunamadı");
  });
});
