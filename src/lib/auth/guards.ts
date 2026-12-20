import { db } from "@/lib/db";
import { getSession } from "@/lib/auth/session";
import { requiresTotp } from "@/lib/auth/totp-policy";

export async function apiUser() {
  const session = await getSession();
  if (!session || session.user.mustChangePassword) return null;
  if (requiresTotp(session.user) && !session.user.totpEnabledAt) return null;
  return session.user;
}

export async function isCampaignParticipant(campaignId: string, userId: string) {
  return Boolean(await db.campaignParticipant.findUnique({ where: { campaignId_userId: { campaignId, userId } }, select: { id: true } }));
}
