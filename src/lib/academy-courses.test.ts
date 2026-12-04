import { describe, expect, it } from "bun:test";
import { ACADEMY_CENTERS } from "./academy";
import {
  ACADEMY_COURSES, BENCHMARK_TYPES, CENTER_CURRICULA, CORE_MODULES, EXTENDED_MODULES, FLAGSHIP_TOTAL, academyCoursePath, courseImage, courseModules, coursesOfCenter,
  getAcademyCourse, moduleImage, moduleOutcomes, outcomeModules,
} from "./academy-courses";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { ACADEMY_FRAMEWORKS } from "./academy-frameworks";
import { OUTCOME_MAP } from "./academy-outcome-map";
import { pathForState, SITEMAP_PATHS, stateForPath } from "./spa-routes";

describe("academy flagship courses", () => {
  it("publishes whole Centers, in order, ten courses each, numbered in sequence", () => {
    CENTER_CURRICULA.forEach((cur, i) => {
      expect(cur.center).toBe(ACADEMY_CENTERS[i].slug);
      expect(cur.courses).toHaveLength(10);
    });
    ACADEMY_COURSES.forEach((c, i) => expect(c.number).toBe(String(i + 1).padStart(3, "0")));
    expect(ACADEMY_COURSES.length).toBeLessThanOrEqual(FLAGSHIP_TOTAL);
  });

  it("gives every course unique slugs, four core modules, outcomes and known frameworks", () => {
    expect(new Set(ACADEMY_COURSES.map((c) => c.slug)).size).toBe(ACADEMY_COURSES.length);
    for (const c of ACADEMY_COURSES) {
      expect(c.slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(c.modules).toHaveLength(4);
      for (const m of courseModules(c)) {
        expect(m.title.length).toBeGreaterThan(3);
        expect(m.topics).toMatch(/\.$/);
        expect(m.description.length).toBeGreaterThan(40);
      }
      expect(c.outcomes.length).toBeGreaterThanOrEqual(4);
      expect(c.description.length).toBeGreaterThan(200);
      expect(c.frameworks.length).toBeGreaterThan(0);
      for (const k of c.frameworks) expect(ACADEMY_FRAMEWORKS[k]).toBeDefined();
    }
    for (const cur of CENTER_CURRICULA) for (const k of cur.frameworks) expect(ACADEMY_FRAMEWORKS[k]).toBeDefined();
  });

  it("extends whole Centers: six extended modules and further benchmarks on every course of an extended Center", () => {
    for (const cur of CENTER_CURRICULA) {
      const extended = cur.courses.filter((c) => c.extended);
      expect([0, cur.courses.length]).toContain(extended.length);
    }
    for (const c of ACADEMY_COURSES) {
      if (!c.extended) { expect(c.benchmarks).toBeUndefined(); continue; }
      expect(c.extended).toHaveLength(EXTENDED_MODULES);
      const titles = courseModules(c).map((m) => m.title);
      expect(new Set(titles).size).toBe(titles.length);
      expect(c.benchmarks!.length).toBeGreaterThanOrEqual(5);
      for (const b of c.benchmarks!) {
        expect(BENCHMARK_TYPES).toContain(b.type);
        expect(b.name.length).toBeGreaterThan(3);
      }
      expect(new Set(c.benchmarks!.map((b) => b.name)).size).toBe(c.benchmarks!.length);
    }
  });

  it("maps every module to at least one outcome and every outcome to a core and an extended module (PF-04)", () => {
    for (const c of ACADEMY_COURSES) {
      const mods = courseModules(c);
      expect(OUTCOME_MAP[c.number]?.length).toBe(mods.length);
      mods.forEach((_, k) => {
        const os = moduleOutcomes(c, k);
        expect(os.length).toBeGreaterThan(0);
        for (const o of os) expect(o >= 1 && o <= c.outcomes.length).toBe(true);
        if (k < 4) expect(os).toEqual([k + 1]);
      });
      c.outcomes.forEach((_, n) => expect(outcomeModules(c, n + 1)).toContain(n + 1));
    }
  });

  it("names traceable sources: no generic literature placeholders in the reference frameworks (PF-10)", () => {
    for (const f of Object.values(ACADEMY_FRAMEWORKS)) {
      expect(f.name).not.toMatch(/^(Established|Applicable|National legal research)/);
      expect(f.issuer).not.toBe("Scholarly literature");
    }
    expect(ACADEMY_FRAMEWORKS["digcomp"].name).toContain("3.0");
  });

  it("completes the curriculum: all 100 courses carry ten modules", () => {
    expect(ACADEMY_COURSES).toHaveLength(100);
    for (const c of ACADEMY_COURSES) expect(courseModules(c)).toHaveLength(CORE_MODULES + EXTENDED_MODULES);
  });

  it("gives every course and module its own photograph, with the image files in place", () => {
    const photos = ACADEMY_COURSES.flatMap((c) => [c.photo, ...courseModules(c).map((m) => m.photo)]);
    expect(new Set(photos).size).toBe(photos.length);
    for (const p of photos) expect(p).toMatch(/^\d{10,13}-[0-9a-f]{12}$/);
    for (const c of ACADEMY_COURSES) {
      for (const f of [courseImage(c), courseImage(c, "card"), ...courseModules(c).map((_, k) => moduleImage(c, k))]) {
        expect(existsSync(join(process.cwd(), "public", f))).toBe(true);
      }
    }
  });

  it("routes the catalogue and every course page both ways and lists them in the sitemap", () => {
    expect(stateForPath("/academy/courses")).toEqual({ view: "academyCourses" });
    expect(pathForState({ view: "academyCourses" })).toBe("/academy/courses");
    for (const c of ACADEMY_COURSES) {
      const path = academyCoursePath(c);
      expect(stateForPath(path)).toEqual({ view: "academyCourse", academyCourseSlug: c.slug });
      expect(pathForState({ view: "academyCourse", academyCourseSlug: c.slug })).toBe(path);
      expect(SITEMAP_PATHS).toContain(path);
      expect(getAcademyCourse(c.slug)).toBe(c);
    }
    // A course under the wrong Center is not a page.
    const first = ACADEMY_COURSES[0];
    const other = ACADEMY_CENTERS.find((c) => c.slug !== first.center.slug)!;
    expect(stateForPath(`/academy/${other.slug}/${first.slug}`)).toBeNull();
    expect(stateForPath("/academy/research-methodology/no-such-course")).toBeNull();
    expect(coursesOfCenter(first.center.slug)).toHaveLength(10);
  });
});
