import { describe, expect, test } from "bun:test";
import { planRoleChange, canExpire, expiryDate } from "@/lib/role-expiry";

const now = new Date("2026-12-01T12:00:00Z");
const reader = { role: "READER", roleRevertTo: null, roleExpiresAt: null };

describe("temporary role grants", () => {
  test("no days means permanent and clears any pending expiry", () => {
    const r = planRoleChange({ newRole: "EDITOR", current: { role: "EDITOR", roleRevertTo: "READER", roleExpiresAt: now } });
    expect(r).toEqual({ roleExpiresAt: null, roleRevertTo: null });
  });
  test("days on a privileged role sets the date and the role to go back to", () => {
    const r = planRoleChange({ newRole: "EDITOR", days: 30, current: reader, now });
    expect(r).toEqual({ roleExpiresAt: expiryDate(30, now), roleRevertTo: "READER" });
    expect((r as { roleExpiresAt: Date }).roleExpiresAt.toISOString()).toBe("2026-12-31T12:00:00.000Z");
  });
  test("extending a timed grant still goes back to the original role", () => {
    const r = planRoleChange({ newRole: "SUPER_ADMIN", days: 7, now, current: { role: "EDITOR", roleRevertTo: "AUTHOR", roleExpiresAt: now } });
    expect((r as { roleRevertTo: string }).roleRevertTo).toBe("AUTHOR");
  });
  test("rejects bad day counts", () => {
    for (const d of [0, -1, 1.5, 400]) expect("error" in planRoleChange({ newRole: "EDITOR", days: d, current: reader })).toBe(true);
  });
  test("rejects a time limit on plain roles", () => {
    expect(canExpire("READER")).toBe(false);
    expect(canExpire("AUTHOR")).toBe(false);
    expect(canExpire("REVIEWER")).toBe(true);
    expect("error" in planRoleChange({ newRole: "AUTHOR", days: 5, current: { ...reader, role: "REVIEWER" } })).toBe(true);
  });
  test("rejects a grant that is the same role the account already has", () => {
    expect("error" in planRoleChange({ newRole: "EDITOR", days: 5, current: { role: "EDITOR", roleRevertTo: null, roleExpiresAt: null } })).toBe(true);
  });
});
