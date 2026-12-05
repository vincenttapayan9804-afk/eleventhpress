import { describe, expect, test } from "bun:test";
import { REGISTER_GROUPS, SOURCE_REGISTER } from "./directory-source-register";
import { CATALOGUE } from "./knowledge-directory-catalogue";

describe("source register", () => {
  test("keys are unique and every link is https", () => {
    expect(new Set(SOURCE_REGISTER.map((s) => s.key)).size).toBe(SOURCE_REGISTER.length);
    for (const s of SOURCE_REGISTER) {
      expect(s.page.startsWith("https://")).toBe(true);
      for (const l of s.links ?? []) expect(l.url.startsWith("https://")).toBe(true);
    }
  });

  test("every group is used and every listing link points at a real catalogue entry", () => {
    const keys = new Set(CATALOGUE.map((e) => e.key));
    for (const g of REGISTER_GROUPS) expect(SOURCE_REGISTER.some((s) => s.group === g.key)).toBe(true);
    for (const s of SOURCE_REGISTER) if (s.listingKey) expect({ key: s.key, ok: keys.has(s.listingKey) }).toEqual({ key: s.key, ok: true });
  });

  test("automation is only claimed where an official API or feed is documented", () => {
    for (const s of SOURCE_REGISTER) {
      if (s.method === "PAGE") expect(s.automation).toBe("MANUAL");
      if (s.automation === "FEED_AVAILABLE") expect((s.links ?? []).length).toBeGreaterThan(0);
    }
  });

  test("metadata services are never a source of listings", () => {
    for (const k of ["openalex", "crossref"]) expect(SOURCE_REGISTER.find((s) => s.key === k)?.use).toBe("ENRICHMENT");
  });
});
