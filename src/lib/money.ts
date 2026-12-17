import { Prisma } from "@prisma/client";

export function formatMoney(value: Prisma.Decimal | string, currency: string) {
  const fixed = new Prisma.Decimal(value).toFixed(2);
  const [whole, fraction] = fixed.split(".");
  const wholeFormatted = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 0 }).format(BigInt(whole));
  const currencyParts = new Intl.NumberFormat("tr-TR", { style: "currency", currency }).formatToParts(0);
  const currencyPart = currencyParts.find((part) => part.type === "currency")?.value ?? currency;
  const prefix = currencyParts.findIndex((part) => part.type === "currency") < currencyParts.findIndex((part) => part.type === "integer");
  return prefix ? `${currencyPart}\u00a0${wholeFormatted},${fraction}` : `${wholeFormatted},${fraction}\u00a0${currencyPart}`;
}
