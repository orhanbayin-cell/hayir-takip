import type { UserRole } from "@prisma/client";

export function canReadConversation(
  user: { id: string; role: UserRole },
  conversation: { type: string; participantIds: string[] }
) {
  if (conversation.participantIds.includes(user.id)) return true;
  return (user.role === "SUPER_ADMIN" || user.role === "USER_ADMIN") && conversation.type === "FEEDBACK";
}

export function canCreateBroadcast(role: UserRole) {
  return role === "SUPER_ADMIN" || role === "USER_ADMIN";
}
