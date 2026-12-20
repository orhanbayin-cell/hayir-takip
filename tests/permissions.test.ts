import { describe, expect, it } from "vitest";
import { canManageUser, canReadDonation, canReadParticipant, donationReadScope } from "../src/lib/auth/permissions";
import { canCreateBroadcast, canReadConversation } from "../src/lib/auth/conversations";

const collectorA = { id: "collector-a", role: "COLLECTOR" as const };
const collectorB = { id: "collector-b", role: "COLLECTOR" as const };
const admin = { id: "admin", role: "SUPER_ADMIN" as const };
const teamAdmin = { id: "team-admin", role: "USER_ADMIN" as const };

describe("kayıt sahipliği ve erişim kapsamı", () => {
  it("collector sorgusunu yalnız kendi kayıtlarıyla sınırlar", () => {
    expect(donationReadScope(collectorA)).toEqual({ recordedById: "collector-a" });
  });

  it("collector başka kullanıcının bağışını veya hedefini okuyamaz", () => {
    expect(canReadDonation(collectorA, { recordedById: "collector-b" })).toBe(false);
    expect(canReadParticipant(collectorA, { userId: "collector-b" })).toBe(false);
  });

  it("ekip yöneticisi yalnızca ekip üyesi hesaplarını yönetebilir", () => {
    expect(canManageUser("USER_ADMIN", "COLLECTOR")).toBe(true);
    expect(canManageUser("USER_ADMIN", "SUPER_ADMIN")).toBe(false);
    expect(canManageUser("USER_ADMIN", "USER_ADMIN")).toBe(false);
    expect(canManageUser("SUPER_ADMIN", "USER_ADMIN")).toBe(true);
  });

  it("ekip yöneticisi kendi bağışını görür, diğer kullanıcıların kayıtlarını göremez", () => {
    expect(canReadDonation(teamAdmin, { recordedById: "team-admin" })).toBe(true);
    expect(canReadDonation(teamAdmin, { recordedById: "collector-a" })).toBe(false);
    expect(donationReadScope(teamAdmin)).toEqual({ recordedById: "team-admin" });
    expect(canReadParticipant(teamAdmin, { userId: "team-admin" })).toBe(false);
    expect(canReadParticipant(teamAdmin, { userId: "collector-a" })).toBe(false);
  });

  it("geri bildirimleri yalnız kullanıcı sahibi ve yöneticiler görebilir; özel konuşma katılımcı kapsamındadır", () => {
    expect(canReadConversation(teamAdmin, { type: "FEEDBACK", participantIds: ["collector-a"] })).toBe(true);
    expect(canReadConversation(collectorB, { type: "FEEDBACK", participantIds: ["collector-a"] })).toBe(false);
    expect(canReadConversation(teamAdmin, { type: "DIRECT", participantIds: ["collector-a", "collector-b"] })).toBe(false);
    expect(canReadConversation(collectorA, { type: "DIRECT", participantIds: ["collector-a", "collector-b"] })).toBe(true);
    expect(canCreateBroadcast("USER_ADMIN")).toBe(true);
    expect(canCreateBroadcast("COLLECTOR")).toBe(false);
  });

  it("süper yönetici tüm kayıtları okuyabilir", () => {
    expect(canReadDonation(admin, { recordedById: "collector-a" })).toBe(true);
    expect(donationReadScope(admin)).toEqual({});
    expect(canReadParticipant(admin, { userId: "collector-b" })).toBe(true);
  });
});
