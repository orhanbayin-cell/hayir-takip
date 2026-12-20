import type { Prisma, UserRole } from "@prisma/client";

export function donationReadScope(user: { id: string; role: UserRole }): Prisma.DonationWhereInput {
  return user.role === "SUPER_ADMIN" ? {} : { recordedById: user.id };
}

export function canReadDonation(user: { id: string; role: UserRole }, donation: { recordedById: string }) {
  return user.role === "SUPER_ADMIN" || ((user.role === "COLLECTOR" || user.role === "USER_ADMIN") && donation.recordedById === user.id);
}

export function canReadParticipant(user: { id: string; role: UserRole }, participant: { userId: string }) {
  return user.role === "SUPER_ADMIN" || (user.role === "COLLECTOR" && participant.userId === user.id);
}

export function canManageUser(adminRole: UserRole, targetRole: UserRole) {
  return adminRole === "SUPER_ADMIN" || (adminRole === "USER_ADMIN" && targetRole === "COLLECTOR");
}
