import { describe, expect, test } from "bun:test";
import { ACADEMY_POLICIES } from "@/lib/academy-policies";
import { academyPolicyCode, academyPolicyPdfFileName, academyPolicyPdfPath, buildAcademyPolicyPdf } from "@/lib/academy-policy-pdf";

describe("Academy policy PDF", () => {
  test("codes are sequential and unique", () => {
    expect(ACADEMY_POLICIES.map(academyPolicyCode)).toEqual(ACADEMY_POLICIES.map((_, i) => `EP-AP-${String(i + 1).padStart(2, "0")}`));
  });

  for (const p of ACADEMY_POLICIES) {
    test(`${p.slug} renders a multi-page branded PDF`, async () => {
      const buf = await buildAcademyPolicyPdf(p);
      expect(buf.subarray(0, 5).toString()).toBe("%PDF-");
      const pages = buf.toString("latin1").match(/\/Type \/Page\b/g)?.length ?? 0;
      expect(pages).toBeGreaterThanOrEqual(3);
      expect(academyPolicyPdfFileName(p)).toMatch(/^eleventh-press-ep-ap-\d\d-[a-z0-9-]+-v\d+\.\d+\.pdf$/);
      expect(academyPolicyPdfPath(p.slug)).toBe(`/academy/policies/${p.slug}/pdf`);
    });
  }
});
