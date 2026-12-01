import { describe, expect, test } from "bun:test";
import { ACADEMY_CENTERS, ACADEMY_FORMATS, academyAccessLabel, getAcademyCenter } from "./academy";
import { SITEMAP_PATHS } from "./spa-routes";

describe("academy", () => {
  test("ten numbered Centers with unique slugs", () => {
    expect(ACADEMY_CENTERS.map((c) => c.number)).toEqual(["01", "02", "03", "04", "05", "06", "07", "08", "09", "10"]);
    expect(new Set(ACADEMY_CENTERS.map((c) => c.slug)).size).toBe(10);
    for (const c of ACADEMY_CENTERS) {
      expect(c.slug).toMatch(/^[a-z0-9-]+$/);
      expect(c.name.startsWith("Center of ")).toBe(true);
      expect(c.focus.length).toBeGreaterThanOrEqual(3);
      expect(getAcademyCenter(c.slug)).toBe(c);
      expect(SITEMAP_PATHS).toContain(`/academy/${c.slug}`);
    }
    expect(SITEMAP_PATHS).toContain("/academy");
  });

  test("five formats A–E with the published access terms", () => {
    expect(ACADEMY_FORMATS.map((f) => f.letter).join("")).toBe("ABCDE");
    const cpd = "Free access (with optional paid International CPD Accredited Certificates)";
    expect(academyAccessLabel(ACADEMY_FORMATS[0])).toBe(cpd);
    expect(academyAccessLabel(ACADEMY_FORMATS[1])).toBe(cpd);
    expect(academyAccessLabel(ACADEMY_FORMATS[2])).toBe("Free access");
    expect(academyAccessLabel(ACADEMY_FORMATS[3])).toBe("Free access");
    expect(academyAccessLabel(ACADEMY_FORMATS[4])).toBe("Free and premium (with optional paid International CPD Accredited Certificates)");
  });
});
