import { describe, expect, test } from "bun:test";
import type { Opportunity } from "@prisma/client";
import { toAdmin, toPublic } from "./knowledge-directory-server";

const now = new Date("2026-12-05T00:00:00Z");
const base = {
  id: "1", slug: "x", title: "X", summary: "S", howToApply: null, area: "research", areas: [], subtype: null, funding: "NOT_STATED",
  selection: "COMPETITIVE", format: "VIRTUAL", coverage: [], fundingNote: null, hasFee: null, feeNote: null, organiserName: "Org",
  organiserUrl: null, organiserRorId: null, officialUrl: "https://x.org", sourceUrl: null, eligibleCountries: [], eligibilityNote: null,
  levels: [], fields: [], languages: [], location: null, opensAt: null, closesAt: null, rolling: false, timezone: null, startsAt: null,
  endsAt: null, verification: "VERIFIED", publishState: "PUBLISHED", lastVerifiedAt: new Date("2026-12-01T00:00:00Z"), verifiedById: "u",
  evidenceUrl: "https://x.org/p", checkNote: "internal", fingerprint: "f", starterKey: null, submittedById: null,
  submitterEmail: "private@example.org", sourceId: null, createdAt: now, updatedAt: now,
} as Opportunity;

describe("public shape", () => {
  test("never exposes the suggester's email or internal notes", () => {
    const p = toPublic(base, now) as Record<string, unknown>;
    expect(p.submitterEmail).toBeUndefined();
    expect(p.checkNote).toBeUndefined();
    expect(JSON.stringify(p)).not.toContain("private@example.org");
  });
  test("recent check keeps Officially verified and shows evidence", () => {
    const p = toPublic(base, now);
    expect(p.verification).toBe("VERIFIED");
    expect(p.evidenceUrl).toBe("https://x.org/p");
  });
  test("a lapsed check drops to Source-listed publicly but stays flagged for checkers", () => {
    const stale = { ...base, lastVerifiedAt: new Date("2026-10-01T00:00:00Z") };
    expect(toPublic(stale, now).verification).toBe("SOURCE_LISTED");
    expect(toPublic(stale, now).evidenceUrl).toBeNull();
    const a = toAdmin(stale, now);
    expect(a.verification).toBe("VERIFIED");
    expect(a.needsRecheck).toBe(true);
  });
});
