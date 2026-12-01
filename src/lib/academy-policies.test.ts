/// <reference types="bun-types" />
import { describe, test, expect } from "bun:test";
import { ACADEMY_POLICIES, academyPolicyNextReview, academyPolicyPath, getAcademyPolicy } from "./academy-policies";
import { SITEMAP_PATHS, stateForPath } from "./spa-routes";
import { CONTACT_TOPIC_MAP } from "./contact-topics";

describe("academy policies", () => {
  test("the ten policies, each with a page and a sitemap entry", () => {
    expect(ACADEMY_POLICIES.map((p) => p.title)).toEqual([
      "Academic Integrity Policy",
      "Responsible AI Use Policy",
      "Research and Citation Policy",
      "Course Development and Review Policy",
      "Learner Assessment and Appeals Policy",
      "Accessibility Policy",
      "Copyright and Open Licensing Policy",
      "Privacy and Data Protection Policy",
      "Instructor and Contributor Policy",
      "Credential Verification Policy",
    ]);
    expect(new Set(ACADEMY_POLICIES.map((p) => p.slug)).size).toBe(ACADEMY_POLICIES.length);
    expect(SITEMAP_PATHS).toContain("/academy/policies");
    for (const p of ACADEMY_POLICIES) {
      expect(getAcademyPolicy(p.slug)).toBe(p);
      expect(stateForPath(academyPolicyPath(p.slug))).toEqual({ view: "academyPolicy", academyPolicySlug: p.slug });
      expect(SITEMAP_PATHS).toContain(academyPolicyPath(p.slug));
    }
  });

  test("every policy is complete and internally consistent", () => {
    for (const p of ACADEMY_POLICIES) {
      expect(p.standards.length).toBeGreaterThanOrEqual(5);
      expect(p.sections.length).toBeGreaterThanOrEqual(4);
      expect(CONTACT_TOPIC_MAP[p.contact]).toBeDefined();
      // Section ids are anchors on the page: unique, and not the fixed ones.
      const ids = p.sections.map((s) => s.id);
      expect(new Set(ids).size).toBe(ids.length);
      expect(ids).not.toContain("standards");
      expect(ids).not.toContain("governance");
      for (const s of p.sections) {
        expect(s.body?.length || s.points?.length || s.steps?.length || s.terms?.length || s.table).toBeTruthy();
        for (const row of s.table?.rows ?? []) expect(row.length).toBe(s.table!.head.length);
      }
      for (const r of p.related) {
        expect(getAcademyPolicy(r)).toBeDefined();
        expect(r).not.toBe(p.slug);
      }
    }
  });

  test("next review follows the review cycle", () => {
    expect(academyPolicyNextReview(getAcademyPolicy("academic-integrity")!)).toBe("December 2027");
    expect(academyPolicyNextReview(getAcademyPolicy("responsible-ai")!)).toBe("June 2027");
  });
});
