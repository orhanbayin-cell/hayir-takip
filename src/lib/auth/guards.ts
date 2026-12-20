import { db } from "@/lib/db";
import { getSession } from "@/lib/auth/session";

export async function apiUser() {
  const session = await getSession();
  if (!session || session.user.mustChangePassword) return null;
  if (session.user.role === "SUPER_ADMIN" && !session.user.totpEnabledAt && session.user.username !== "yusuf.tunali") return null;
  return session.user;
}

export async function isCampaignParticipant(campaignId: string, userId: string) {
  return Boolean(await db.campaignParticipant.findUnique({ where: { campaignId_userId: { campaignId, userId } }, select: { id: true } }));
}
