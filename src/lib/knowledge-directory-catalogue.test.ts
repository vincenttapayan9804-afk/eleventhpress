import { describe, expect, test } from "bun:test";
import { CATALOGUE, CATALOGUE_CHECKED_ON, CATALOGUE_UPDATED, catalogueRecord, sameAsCatalogue } from "./knowledge-directory-catalogue";
import { AREA_KEYS, LEVELS, COVERAGE, opportunityInputSchema, opportunityStatus } from "./knowledge-directory";
import { isDeadLink } from "./knowledge-directory-server";

const NOW = new Date("2026-12-05T12:00:00Z");

describe("curated catalogue", () => {
  test("keys are unique and every entry passes the same checks as a checker's form", () => {
    expect(new Set(CATALOGUE.map((e) => e.key)).size).toBe(CATALOGUE.length);
    for (const e of CATALOGUE) {
      const r = catalogueRecord(e);
      const parsed = opportunityInputSchema.safeParse({
        ...r,
        opensAt: r.opensAt?.toISOString() ?? null,
        closesAt: r.closesAt?.toISOString() ?? null,
        startsAt: r.startsAt?.toISOString() ?? null,
        endsAt: r.endsAt?.toISOString() ?? null,
      });
      if (!parsed.success) throw new Error(`${e.key}: ${parsed.error.issues.map((i) => `${i.path.join(".")} ${i.message}`).join("; ")}`);
    }
  });

  test("only official https links, valid taxonomy and our own words", () => {
    for (const e of CATALOGUE) {
      expect(e.officialUrl.startsWith("https://")).toBe(true);
      expect(AREA_KEYS).toContain(e.area);
      for (const l of e.levels ?? []) expect(LEVELS as readonly string[]).toContain(l);
      for (const c of e.coverage ?? []) expect(COVERAGE as readonly string[]).toContain(c);
      expect(e.summary.length).toBeGreaterThanOrEqual(40);
      // Fee status must be known for anything we call free.
      if (e.funding === "FREE_ACCESS") expect(e.hasFee).toBe(false);
    }
  });

  test("covers all 15 areas", () => {
    const covered = new Set(CATALOGUE.flatMap((e) => [e.area, ...(e.areas ?? [])]));
    for (const k of AREA_KEYS) expect(covered.has(k)).toBe(true);
  });

  test("every area has at least 15 listings", () => {
    for (const k of AREA_KEYS) {
      const n = CATALOGUE.filter((e) => e.area === k || e.areas?.includes(k)).length;
      expect({ area: k, enough: n >= 15 }).toEqual({ area: k, enough: true });
    }
  });

  test("organiser deadlines are stored in the organiser's time zone", () => {
    const shared = catalogueRecord(CATALOGUE.find((e) => e.key === "commonwealth-shared")!);
    expect(shared.closesAt?.toISOString()).toBe("2026-12-08T16:00:00.000Z"); // 16:00 GMT
    const chevening = catalogueRecord(CATALOGUE.find((e) => e.key === "chevening")!);
    expect(chevening.closesAt?.toISOString()).toBe("2026-10-06T11:00:00.000Z"); // 12:00 BST
    const gates = catalogueRecord(CATALOGUE.find((e) => e.key === "gates-cambridge")!);
    expect(gates.closesAt?.toISOString()).toBe("2026-12-08T23:59:59.000Z"); // end of the day
  });

  test("statuses on the check date are honest", () => {
    const status = (k: string) => opportunityStatus({ ...catalogueRecord(CATALOGUE.find((e) => e.key === k)!), publishState: "PUBLISHED" }, NOW);
    expect(status("commonwealth-shared")).toBe("OPEN");
    expect(status("eu-blue-book")).toBe("UPCOMING");
    expect(status("hult-prize")).toBe("OPEN");
    expect(status("chevening")).toBe("CLOSED");
    expect(status("msca-pf")).toBe("CLOSED");
    expect(status("mit-ocw")).toBe("OPEN");
  });

  test("a closed entry always says when the next round is unknown", () => {
    for (const e of CATALOGUE) {
      const r = catalogueRecord(e);
      if (r.closesAt && r.closesAt < NOW) expect(`${e.howToApply} ${e.eligibilityNote ?? ""}`).toMatch(/haven't been announced|will open|closed on/);
    }
  });

  test("sameAsCatalogue spots real changes only", () => {
    const r = catalogueRecord(CATALOGUE[0]);
    const stored = { ...r, closesAt: r.closesAt ? new Date(r.closesAt.getTime()) : null, id: "x", slug: "y" };
    expect(sameAsCatalogue(stored, r)).toBe(true);
    expect(sameAsCatalogue({ ...stored, summary: "changed" }, r)).toBe(false);
    expect(sameAsCatalogue({ ...stored, closesAt: new Date(0) }, r)).toBe(false);
  });

  test("resync marker is not older than the check date", () => {
    expect(new Date(CATALOGUE_UPDATED) >= new Date(`${CATALOGUE_CHECKED_ON}T00:00:00Z`)).toBe(true);
  });

  test("only 404 and 410 count as a dead link", () => {
    expect(isDeadLink(404)).toBe(true);
    expect(isDeadLink(410)).toBe(true);
    for (const s of [200, 301, 403, 429, 500, 503]) expect(isDeadLink(s)).toBe(false);
  });
});
