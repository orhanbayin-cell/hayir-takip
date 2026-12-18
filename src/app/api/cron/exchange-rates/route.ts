import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { syncActiveCampaignRates } from "@/lib/exchange/sync";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const authorization = request.headers.get("authorization") ?? "";
  const expected = secret ? `Bearer ${secret}` : "";
  const receivedBytes = Buffer.from(authorization);
  const expectedBytes = Buffer.from(expected);
  if (!secret || receivedBytes.length !== expectedBytes.length || !timingSafeEqual(receivedBytes, expectedBytes)) {
    return NextResponse.json({ error: "Yetkisiz." }, { status: 401 });
  }

  try {
    return NextResponse.json(await syncActiveCampaignRates());
  } catch {
    return NextResponse.json({ error: "TCMB kurları alınamadı." }, { status: 502 });
  }
}
