import type { DonationWhereInput } from "@prisma/client";
import type { UserRole } from "@prisma/client";

export function donationReadScope(user: { id: string; role: UserRole }): DonationWhereInput {
  return user.role === "SUPER_ADMIN" ? {} : { recordedById: user.id };
}

export function canReadDonation(user: { id: string; role: UserRole }, donation: { recordedById: string }) {
  return user.role === "SUPER_ADMIN" || donation.recordedById === user.id;
}

export function canReadParticipant(user: { id: string; role: UserRole }, participant: { userId: string }) {
  return user.role === "SUPER_ADMIN" || participant.userId === user.id;
}
