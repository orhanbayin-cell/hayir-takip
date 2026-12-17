import { describe, expect, it } from "vitest";
import { canReadDonation, canReadParticipant, donationReadScope } from "../src/lib/auth/permissions";

const collectorA = { id: "collector-a", role: "COLLECTOR" as const };
const collectorB = { id: "collector-b", role: "COLLECTOR" as const };
const admin = { id: "admin", role: "SUPER_ADMIN" as const };

describe("kayıt sahipliği ve erişim kapsamı", () => {
  it("collector sorgusunu yalnız kendi kayıtlarıyla sınırlar", () => {
    expect(donationReadScope(collectorA)).toEqual({ recordedById: "collector-a" });
  });

  it("collector başka kullanıcının bağışını veya hedefini okuyamaz", () => {
    expect(canReadDonation(collectorA, { recordedById: "collector-b" })).toBe(false);
    expect(canReadParticipant(collectorA, { userId: "collector-b" })).toBe(false);
  });

  it("kullanıcı kendi kayıtlarını, yönetici tüm kayıtları okuyabilir", () => {
    expect(canReadDonation(collectorA, { recordedById: "collector-a" })).toBe(true);
    expect(donationReadScope(admin)).toEqual({});
    expect(canReadParticipant(admin, { userId: "collector-b" })).toBe(true);
  });
});
