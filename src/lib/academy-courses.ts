/**
 * The Academy's 100 flagship courses, ten per Center.
 *
 * Course titles, module statements, Center mandates and reference
 * frameworks follow the official portfolio "International Open Academy:
 * 100 Flagship Courses" (Version 1.0, 2 December 2026). Each course is
 * organised into four modules. Descriptions and learning outcomes are
 * the Academy's catalogue text for each course.
 *
 * Pages: /academy/courses (catalogue), /academy/<center> (the Center's
 * courses) and /academy/<center>/<course> (one course).
 *
 * Honesty rule: these are published curriculum outlines. Enrolment, course
 * duration, credit and credential status are set in each course's master
 * syllabus and are shown as "in preparation" until then.
 */

import { ACADEMY_CENTERS, type AcademyCenter } from "./academy";
import { CENTER_01 } from "./academy-courses/center-01";
import { CENTER_02 } from "./academy-courses/center-02";
import { CENTER_03 } from "./academy-courses/center-03";
import { CENTER_04 } from "./academy-courses/center-04";
import { CENTER_05 } from "./academy-courses/center-05";
import { CENTER_06 } from "./academy-courses/center-06";
import { CENTER_07 } from "./academy-courses/center-07";
import { CENTER_08 } from "./academy-courses/center-08";
import { CENTER_09 } from "./academy-courses/center-09";
import { CENTER_10 } from "./academy-courses/center-10";

export type CourseLevel = "Foundation" | "Intermediate" | "Advanced";

export interface AcademyModule {
  /** Unsplash photo id of the module image (Unsplash Licence). */
  photo: string;
  /** Short module title. */
  title: string;
  /** The official module statement, verbatim from the portfolio. */
  topics: string;
  /** What the module does, in one or two sentences. */
  description: string;
}

export interface AcademyCourse {
  /** Three-digit catalogue number, "001"–"100". */
  number: string;
  /** Unsplash photo id of the course cover (Unsplash Licence). */
  photo: string;
  slug: string;
  title: string;
  level: CourseLevel;
  /** One sentence for cards and metadata. */
  summary: string;
  /** The course description, one paragraph. */
  description: string;
  /** What a learner can do by the end. */
  outcomes: string[];
  modules: [AcademyModule, AcademyModule, AcademyModule, AcademyModule];
  /** Keys into ACADEMY_FRAMEWORKS: the benchmarks this course draws on most. */
  frameworks: string[];
}

export interface CenterCurriculum {
  center: string;
  /** The academic division's name in the portfolio. */
  school: string;
  mandate: string;
  /** Keys into ACADEMY_FRAMEWORKS: the Center's reference frameworks. */
  frameworks: string[];
  /** Who the Center's courses are for. */
  audience: string[];
  courses: AcademyCourse[];
}

/** Curricula published so far, in Center order. */
export const CENTER_CURRICULA: CenterCurriculum[] = [CENTER_01, CENTER_02, CENTER_03, CENTER_04, CENTER_05, CENTER_06, CENTER_07, CENTER_08, CENTER_09, CENTER_10];

export interface CatalogCourse extends AcademyCourse {
  center: AcademyCenter;
}

export const ACADEMY_COURSES: CatalogCourse[] = CENTER_CURRICULA.flatMap((cur) => {
  const center = ACADEMY_CENTERS.find((c) => c.slug === cur.center)!;
  return cur.courses.map((course) => ({ ...course, center }));
});

/** Total courses in the portfolio once every Center is published. */
export const FLAGSHIP_TOTAL = 100;

export function getCenterCurriculum(centerSlug: string | null | undefined): CenterCurriculum | undefined {
  return centerSlug ? CENTER_CURRICULA.find((c) => c.center === centerSlug) : undefined;
}

export function getAcademyCourse(slug: string | null | undefined): CatalogCourse | undefined {
  return slug ? ACADEMY_COURSES.find((c) => c.slug === slug) : undefined;
}

export function coursesOfCenter(centerSlug: string): CatalogCourse[] {
  return ACADEMY_COURSES.filter((c) => c.center.slug === centerSlug);
}

/** Path of a course page. */
export function academyCoursePath(course: Pick<CatalogCourse, "slug" | "center">): string {
  return `/academy/${course.center.slug}/${course.slug}`;
}

/** Path of the course catalogue. */
export const ACADEMY_COURSES_PATH = "/academy/courses";

/**
 * Images, a different photograph for every course and every module, fetched
 * from Unsplash by scripts/fetch-academy-photos.ts into /public/academy/courses.
 * Course: <n>.webp (1600×900) and <n>-640.webp; module k: <n>-m<k>.webp (800×450).
 */
export function courseImage(course: Pick<AcademyCourse, "number">, size: "full" | "card" = "full"): string {
  return `/academy/courses/${course.number}${size === "card" ? "-640" : ""}.webp`;
}
export function moduleImage(course: Pick<AcademyCourse, "number">, index: number): string {
  return `/academy/courses/${course.number}-m${index + 1}.webp`;
}

/** Catalogue code shown on the course, e.g. "EPA 001". */
export function courseCode(course: Pick<AcademyCourse, "number">): string {
  return `EPA ${course.number}`;
}

/** Meta description for a course page. */
export function courseDescription(course: CatalogCourse): string {
  return `${courseCode(course)} · ${course.title}, a flagship course of the ${course.center.name}. ${course.summary}`;
}
