"use client";

/**
 * The Academy's flagship courses: the catalogue (/academy/courses), a course
 * page (/academy/<center>/<course>), and the pieces the Center page reuses
 * (course cards, course art, the Center's curriculum section). Content lives
 * in src/lib/academy-courses.ts and src/lib/academy-frameworks.ts.
 *
 * Interactive parts: catalogue search and filters (Center, level,
 * benchmark), course art that follows the pointer, the module explorer
 * (tabs, arrow keys), and the benchmark explorer on Center pages.
 */

import { useMemo, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import * as TabsPrimitive from "@radix-ui/react-tabs";
import {
  ArrowDown, ArrowLeft, ArrowRight, Award, BookOpenCheck, Check, Clock, ExternalLink, Filter, GraduationCap,
  Landmark, Layers, Link2, Mail, Route, Search, ShieldCheck, Target, Users, X,
} from "lucide-react";
import { toast } from "sonner";
import { SpaLink } from "@/components/spa-link";
import { useApp } from "@/lib/store";
import { cn } from "@/lib/utils";
import { ACADEMY_CENTERS, type AcademyCenter } from "@/lib/academy";
import {
  ACADEMY_COURSES, BENCHMARK_TYPES, CENTER_CURRICULA, CORE_MODULES, FLAGSHIP_TOTAL, MODULES_TOTAL, courseCode, courseImage, courseModules,
  coursesOfCenter, getAcademyCourse, getCenterCurriculum, isExtendedModule, listNumbers, moduleCountWord, moduleImage, moduleOutcomes, outcomeModules,
  type CatalogCourse, type CourseLevel,
} from "@/lib/academy-courses";
import { FRAMEWORK_DISCLAIMER, getFramework, type AcademyFramework } from "@/lib/academy-frameworks";

const LEVELS: CourseLevel[] = ["Foundation", "Intermediate", "Advanced"];

/** Standard statements shown on every course page (EPA-QAS-001 learner information requirements). */
const COURSE_POLICY_STATEMENTS = [
  { slug: "responsible-ai", label: "AI use", text: "What AI help is permitted in assessed work, and how to disclose it." },
  { slug: "accessibility", label: "Accessibility", text: "Materials are designed to WCAG 2.2 AA; adjustments are available on request." },
  { slug: "privacy-data-protection", label: "Privacy", text: "How learner data is collected, used and protected." },
  { slug: "assessment-appeals", label: "Assessment and appeals", text: "How work is assessed and how to appeal a result." },
] as const;
const shortCenter = (c: AcademyCenter) => c.name.replace(/^Center of /, "");

/* ───────────────────────────── course art ───────────────────────────── */

/** Small deterministic PRNG, so each course always gets the same artwork. */
function prng(seed: number) {
  let a = seed * 2654435761;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FOCUS = ["50% 50%", "30% 40%", "70% 35%", "50% 25%", "35% 65%", "65% 60%", "45% 30%", "55% 70%", "25% 50%", "75% 45%"];
const GOLD = "oklch(0.86 0.09 82)";

/** A gold line motif over the Center's artwork: one of four families, laid out from the course number. */
function Motif({ seed }: { seed: number }) {
  const r = prng(seed);
  const family = seed % 4;
  const els: ReactNode[] = [];
  if (family === 0) {
    const cx = 260 + r() * 120, cy = 40 + r() * 140;
    for (let i = 1; i <= 7; i++) els.push(<circle key={i} cx={cx} cy={cy} r={i * 26} fill="none" stroke={GOLD} strokeOpacity={0.5 - i * 0.05} strokeWidth={i === 3 ? 1.4 : 0.7} />);
    els.push(<circle key="c" cx={cx} cy={cy} r={4} fill={GOLD} />);
  } else if (family === 1) {
    const pts = Array.from({ length: 11 }, () => [40 + r() * 340, 20 + r() * 200] as const);
    pts.forEach(([x, y], i) => {
      const [nx, ny] = pts[(i + 1) % pts.length];
      if (i < pts.length - 1) els.push(<line key={`l${i}`} x1={x} y1={y} x2={nx} y2={ny} stroke={GOLD} strokeOpacity={0.35} strokeWidth={0.8} />);
      els.push(<circle key={`p${i}`} cx={x} cy={y} r={i % 3 === 0 ? 3.2 : 1.8} fill={GOLD} fillOpacity={i % 3 === 0 ? 0.95 : 0.6} />);
    });
  } else if (family === 2) {
    const tilt = 20 + r() * 40;
    for (let i = 0; i < 16; i++) els.push(<line key={i} x1={-100 + i * 36} y1={260} x2={-100 + i * 36 + tilt * 3} y2={-20} stroke={GOLD} strokeOpacity={i % 4 === 0 ? 0.5 : 0.18} strokeWidth={i % 4 === 0 ? 1.2 : 0.6} />);
  } else {
    const cx = 200 + r() * 140, cy = 120;
    for (let i = 0; i < 4; i++) {
      const rot = r() * 180;
      els.push(<ellipse key={i} cx={cx} cy={cy} rx={150 - i * 22} ry={46 + i * 6} fill="none" stroke={GOLD} strokeOpacity={0.42} strokeWidth={0.8} transform={`rotate(${rot} ${cx} ${cy})`} />);
    }
    els.push(<circle key="c" cx={cx} cy={cy} r={6} fill="none" stroke={GOLD} strokeWidth={1.5} />);
  }
  return (
    <svg className="course-art-motif" viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" aria-hidden>
      {els}
    </svg>
  );
}

/**
 * Artwork. With a course: the course's own cover photo, under a light brand
 * gradient. Without one: the Center's image under a gradient and a gold
 * motif. With `interactive`, the layers drift with the pointer (not with
 * reduced motion).
 */
export function CourseArt({
  course, center, className, children, interactive = true, priority = false, sizes = "(min-width: 1024px) 400px, 100vw",
}: {
  course?: Pick<CatalogCourse, "number">;
  center: AcademyCenter;
  className?: string;
  children?: ReactNode;
  interactive?: boolean;
  priority?: boolean;
  sizes?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const seed = course ? Number(course.number) : ACADEMY_CENTERS.indexOf(center) * 7 + 3;
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el || e.pointerType === "touch") return;
    const b = el.getBoundingClientRect();
    el.style.setProperty("--mx", ((e.clientX - b.left) / b.width - 0.5).toFixed(3));
    el.style.setProperty("--my", ((e.clientY - b.top) / b.height - 0.5).toFixed(3));
  };
  const leave = () => {
    ref.current?.style.setProperty("--mx", "0");
    ref.current?.style.setProperty("--my", "0");
  };
  return (
    <div
      ref={ref}
      className={cn("course-art relative", className)}
      onPointerMove={interactive ? move : undefined}
      onPointerLeave={interactive ? leave : undefined}
    >
      <img
        src={course ? courseImage(course) : `${center.image}.webp`}
        srcSet={course ? `${courseImage(course, "card")} 640w, ${courseImage(course)} 1600w` : `${center.image}-320.webp 320w, ${center.image}.webp 640w`}
        sizes={sizes}
        alt=""
        width={640}
        height={640}
        loading={priority ? "eager" : "lazy"}
        decoding="async"
        className="course-art-img"
        style={{ objectPosition: course ? "50% 50%" : FOCUS[seed % FOCUS.length] } as CSSProperties}
      />
      <span className={cn("course-art-shade", course && "course-art-shade-photo")} aria-hidden />
      {!course && <Motif seed={seed} />}
      {children && <div className="relative z-[2] h-full">{children}</div>}
    </div>
  );
}

/* ───────────────────────────── shared pieces ───────────────────────────── */

function useOpenCourse() {
  const { openAcademyCourse } = useApp();
  return (slug: string) => { openAcademyCourse(slug); window.scrollTo({ top: 0 }); };
}

function FrameworkChip({ fw, active, onClick }: { fw: AcademyFramework; active?: boolean; onClick?: () => void }) {
  const base = "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[0.7rem] font-semibold transition-colors";
  if (!onClick) return <span className={cn(base, "border-primary/20 bg-primary/5 text-primary")}>{fw.short}</span>;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(base, "outline-none focus-visible:ring-2 focus-visible:ring-primary", active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground/80 hover:border-primary/50")}
    >
      <ShieldCheck className="h-3 w-3" aria-hidden /> {fw.short}
    </button>
  );
}

function FrameworkCard({ fw }: { fw: AcademyFramework }) {
  return (
    <li className="flex h-full flex-col rounded-2xl border border-border bg-card p-5">
      <div className="flex items-center justify-between gap-3">
        <span className="rounded-full bg-[oklch(0.86_0.09_82/0.18)] px-2.5 py-0.5 text-[0.65rem] font-semibold uppercase tracking-wider text-[oklch(0.45_0.09_75)] dark:text-[oklch(0.86_0.09_82)]">{fw.kind}</span>
        <ShieldCheck className="h-4 w-4 text-primary" aria-hidden />
      </div>
      <h4 className="mt-3 font-display text-lg font-semibold leading-snug">{fw.name}</h4>
      <p className="mt-1 text-xs font-medium text-muted-foreground">{fw.issuer}</p>
      <p className="mt-3 text-sm leading-relaxed text-foreground/85">{fw.description}</p>
      {fw.url && (
        <a href={fw.url} target="_blank" rel="noopener noreferrer" className="mt-auto inline-flex items-center gap-1.5 pt-4 text-xs font-semibold text-primary hover:underline">
          Official source <ExternalLink className="h-3 w-3" aria-hidden />
        </a>
      )}
    </li>
  );
}

const frameworksOf = (keys: string[]) => keys.map(getFramework).filter((f): f is AcademyFramework => !!f);

/* ───────────────────────────── course card ───────────────────────────── */

export function CourseCard({ course, showCenter = true }: { course: CatalogCourse; showCenter?: boolean }) {
  const open = useOpenCourse();
  return (
    <SpaLink
      to={{ view: "academyCourse", academyCourseSlug: course.slug }}
      onNavigate={() => open(course.slug)}
      className="academy-card group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card outline-none focus-visible:ring-2 focus-visible:ring-primary"
      data-testid={`course-card-${course.number}`}
    >
      <CourseArt course={course} center={course.center} className="h-44 flex-shrink-0" sizes="(min-width: 1024px) 380px, (min-width: 640px) 50vw, 100vw">
        <div className="flex h-full flex-col justify-between p-4 text-white">
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-full bg-black/35 px-2.5 py-1 text-[0.65rem] font-semibold uppercase tracking-[0.16em] backdrop-blur">{courseCode(course)}</span>
            <span className="rounded-full border border-white/25 bg-white/10 px-2.5 py-1 text-[0.65rem] font-semibold backdrop-blur">{course.level}</span>
          </div>
          {/* Modules preview, revealed on hover or focus */}
          <ol className="course-card-modules space-y-1 text-[0.72rem] leading-snug" aria-hidden>
            {courseModules(course).slice(0, CORE_MODULES).map((m, i) => (
              <li key={m.title} className="flex gap-2"><span className="font-semibold text-[oklch(0.86_0.09_82)]">{i + 1}</span> {m.title}</li>
            ))}
            {course.extended?.length ? <li className="pl-4 text-white/70">+ {course.extended.length} more modules</li> : null}
          </ol>
        </div>
      </CourseArt>
      <div className="flex flex-1 flex-col p-5">
        {showCenter && <p className="text-[0.65rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">{shortCenter(course.center)}</p>}
        <h3 className="mt-1.5 font-display text-lg font-semibold leading-snug">{course.title}</h3>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{course.summary}</p>
        <ul className="mt-4 flex flex-wrap gap-1.5" role="list" aria-label="Benchmark frameworks">
          {frameworksOf(course.frameworks).slice(0, 3).map((fw) => <li key={fw.key}><FrameworkChip fw={fw} /></li>)}
        </ul>
        <span className="mt-auto flex items-center justify-between pt-5 text-sm font-semibold text-primary">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground"><Layers className="h-3.5 w-3.5" aria-hidden /> {courseModules(course).length} modules</span>
          <span className="inline-flex items-center gap-1.5">View course <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden /></span>
        </span>
      </div>
    </SpaLink>
  );
}

/* ───────────────────────────── Center page section ───────────────────────────── */

/** On a Center page: mandate, benchmark explorer and the Center's ten courses. */
export function CenterCurriculumSection({ center }: { center: AcademyCenter }) {
  const curriculum = getCenterCurriculum(center.slug);
  const [selected, setSelected] = useState<string | null>(null);
  if (!curriculum) return null;
  const courses = coursesOfCenter(center.slug);
  const frameworks = frameworksOf(curriculum.frameworks);
  const fw = selected ? getFramework(selected) : undefined;
  const linked = selected ? courses.filter((c) => c.frameworks.includes(selected)) : [];

  return (
    <section aria-labelledby="center-courses" className="scroll-mt-24" id="flagship-courses">
      <p className="eyebrow">Flagship curriculum</p>
      <h2 id="center-courses" className="mt-2 font-display text-3xl font-semibold">Ten flagship courses</h2>
      <div className="academy-rule mt-4" aria-hidden />

      <div className="mt-8 grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <figure className="rounded-2xl border border-border bg-card p-6">
          <p className="text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-primary">Academic mandate</p>
          <blockquote className="mt-3 font-display text-xl leading-snug sm:text-2xl">{curriculum.mandate}</blockquote>
        </figure>
        <div className="rounded-2xl border border-border bg-card p-6">
          <p className="flex items-center gap-2 text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-primary"><Users className="h-3.5 w-3.5" aria-hidden /> Who it is for</p>
          <ul className="mt-3 space-y-2" role="list">
            {curriculum.audience.map((a) => (
              <li key={a} className="flex items-start gap-2 text-sm"><Check className="mt-0.5 h-4 w-4 flex-shrink-0 text-primary" aria-hidden /> {a}</li>
            ))}
          </ul>
        </div>
      </div>

      {/* Benchmark explorer */}
      <div className="mt-5 rounded-2xl border border-border bg-muted/30 p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="flex items-center gap-2 text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-primary"><ShieldCheck className="h-3.5 w-3.5" aria-hidden /> Reference frameworks</p>
          <p className="text-xs text-muted-foreground">Select a framework to see what it is and which courses draw on it.</p>
        </div>
        <ul className="mt-4 flex flex-wrap gap-2" role="list">
          {frameworks.map((f) => (
            <li key={f.key}><FrameworkChip fw={f} active={selected === f.key} onClick={() => setSelected(selected === f.key ? null : f.key)} /></li>
          ))}
        </ul>
        {fw && (
          <div className="mt-5 rounded-xl border border-primary/25 bg-card p-5" aria-live="polite">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[0.65rem] font-semibold uppercase tracking-wider text-muted-foreground">{fw.kind} · {fw.issuer}</p>
                <h3 className="mt-1 font-display text-lg font-semibold">{fw.name}</h3>
              </div>
              <button type="button" onClick={() => setSelected(null)} className="rounded-full p-1 text-muted-foreground hover:text-foreground" aria-label="Close"><X className="h-4 w-4" /></button>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-foreground/85">{fw.description}</p>
            <p className="mt-3 text-xs font-semibold text-foreground/80">
              {linked.length ? `Highlighted in ${linked.length} course${linked.length > 1 ? "s" : ""}: ${linked.map((c) => courseCode(c)).join(", ")}` : "A reference for the Center's curriculum as a whole."}
            </p>
            {fw.url && (
              <a href={fw.url} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline">
                Official source <ExternalLink className="h-3 w-3" aria-hidden />
              </a>
            )}
          </div>
        )}
        <p className="mt-4 text-xs leading-relaxed text-muted-foreground">{FRAMEWORK_DISCLAIMER}</p>
      </div>

      <ul className="mt-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-3" role="list">
        {courses.map((c) => (
          <li key={c.slug} className={cn(selected && !c.frameworks.includes(selected) && "opacity-45 transition-opacity")}>
            <CourseCard course={c} showCenter={false} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ───────────────────────────── /academy/courses ───────────────────────────── */

export function AcademyCoursesView() {
  const { setView, openAcademyCenter } = useApp();
  const [query, setQuery] = useState("");
  const [center, setCenter] = useState<string>("all");
  const [level, setLevel] = useState<CourseLevel | "all">("all");
  const [framework, setFramework] = useState<string>("all");

  const frameworkOptions = useMemo(() => {
    const keys = [...new Set(ACADEMY_COURSES.flatMap((c) => c.frameworks))];
    return frameworksOf(keys).sort((a, b) => a.short.localeCompare(b.short));
  }, []);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ACADEMY_COURSES.filter(
      (c) =>
        (center === "all" || c.center.slug === center) &&
        (level === "all" || c.level === level) &&
        (framework === "all" || c.frameworks.includes(framework)) &&
        (!q || [c.title, c.summary, c.number, ...courseModules(c).flatMap((m) => [m.title, m.topics]), ...(c.benchmarks ?? []).map((b) => b.name)].some((t) => t.toLowerCase().includes(q))),
    );
  }, [query, center, level, framework]);

  const published = ACADEMY_COURSES.length;
  const filtered = query || center !== "all" || level !== "all" || framework !== "all";
  const reset = () => { setQuery(""); setCenter("all"); setLevel("all"); setFramework("all"); };
  const chip = (active: boolean) =>
    cn(
      "flex-shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary",
      active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground/80 hover:border-primary/40",
    );

  return (
    <div data-testid="academy-courses">
      <section className="academy-hero">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 pb-14 pt-8 sm:px-6 lg:grid-cols-[1.3fr_1fr] lg:items-end lg:px-8 lg:pb-20">
          <div>
            <nav aria-label="Breadcrumb" className="academy-muted flex flex-wrap items-center gap-1.5 text-xs">
              <SpaLink to={{ view: "academy" }} onNavigate={() => { setView("academy"); window.scrollTo({ top: 0 }); }} className="font-medium hover:text-white">Academy</SpaLink>
              <span aria-hidden>/</span>
              <span className="text-white/95" aria-current="page">Flagship Courses</span>
            </nav>
            <p className="academy-eyebrow mt-10">International Open Academy</p>
            <h1 className="mt-4 text-balance font-display text-4xl font-semibold leading-[1.08] sm:text-5xl lg:text-[3.4rem]">
              {FLAGSHIP_TOTAL} Flagship Courses
            </h1>
            <p className="academy-muted mt-5 max-w-2xl text-lg leading-relaxed">
              Ten courses in each of the Academy&apos;s ten Centers. Every course is built on four core modules and six more, and is designed against
              recognised international frameworks for research, scholarship, education and professional practice.
            </p>
            <button
              type="button"
              onClick={() => document.getElementById("course-catalogue")?.scrollIntoView({ behavior: "smooth" })}
              className="mt-8 inline-flex h-11 items-center gap-2 rounded-full bg-[oklch(0.86_0.09_82)] px-6 text-sm font-semibold text-[oklch(0.22_0.09_292)] shadow-lg shadow-black/20 transition-transform hover:-translate-y-0.5"
            >
              Browse the catalogue <ArrowDown className="h-4 w-4" aria-hidden />
            </button>
          </div>
          <dl className="academy-glass grid grid-cols-2 gap-px overflow-hidden rounded-2xl">
            {[
              { k: "Courses published", v: `${published}${published < FLAGSHIP_TOTAL ? ` / ${FLAGSHIP_TOTAL}` : ""}`, icon: GraduationCap },
              { k: "Centers", v: String(ACADEMY_CENTERS.length), icon: Landmark },
              { k: "Modules", v: String(MODULES_TOTAL), icon: Layers },
              { k: "Benchmark frameworks", v: String(frameworkOptions.length), icon: ShieldCheck },
            ].map(({ k, v, icon: I }) => (
              <div key={k} className="bg-white/[0.03] p-5">
                <I className="academy-gold h-5 w-5" aria-hidden />
                <dd className="mt-3 font-display text-3xl font-semibold leading-none">{v}</dd>
                <dt className="academy-muted mt-1.5 text-xs">{k}</dt>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
        {/* Centers strip */}
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-5" role="list" aria-label="Courses by Center">
          {ACADEMY_CENTERS.map((c) => {
            const count = coursesOfCenter(c.slug).length;
            return (
              <li key={c.slug}>
                <button
                  type="button"
                  onClick={() => { setCenter(center === c.slug ? "all" : c.slug); document.getElementById("course-catalogue")?.scrollIntoView({ behavior: "smooth" }); }}
                  aria-pressed={center === c.slug}
                  disabled={!count}
                  className={cn(
                    "group relative block w-full overflow-hidden rounded-xl border text-left outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-default",
                    center === c.slug ? "border-primary ring-2 ring-primary" : "border-border",
                  )}
                >
                  <CourseArt center={c} className="h-24" interactive={false} sizes="200px">
                    <div className="flex h-full flex-col justify-end p-3 text-white">
                                            <span className="text-xs font-semibold leading-tight">{shortCenter(c)}</span>
                    </div>
                  </CourseArt>
                  <span className="block bg-card px-3 py-1.5 text-[0.65rem] font-medium text-muted-foreground">
                    {count ? `${count} courses` : "Curriculum publishing"}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        {/* Filters */}
        <section id="course-catalogue" className="scroll-mt-24 pt-12" aria-labelledby="catalogue-title">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="eyebrow">Course catalogue</p>
              <h2 id="catalogue-title" className="mt-2 font-display text-3xl font-semibold">Find a course</h2>
            </div>
            {published < FLAGSHIP_TOTAL && (
              <div className="w-full max-w-xs">
                <p className="text-xs text-muted-foreground">{published} of {FLAGSHIP_TOTAL} course outlines published</p>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${(published / FLAGSHIP_TOTAL) * 100}%` }} /></div>
              </div>
            )}
          </div>

          <div className="mt-6 grid gap-3 rounded-2xl border border-border bg-card p-4 lg:grid-cols-[1fr_auto_auto] lg:items-center">
            <label className="relative block">
              <span className="sr-only">Search courses and modules</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search courses and modules, e.g. meta-analysis"
                className="h-10 w-full rounded-full border border-border bg-background pl-9 pr-9 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary"
                data-testid="course-search"
              />
              {query && (
                <button type="button" onClick={() => setQuery("")} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted-foreground hover:text-foreground" aria-label="Clear search">
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </label>
            <label className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
              <Landmark className="h-4 w-4" aria-hidden /> <span className="sr-only">Center</span>
              <select value={center} onChange={(e) => setCenter(e.target.value)} className="h-10 rounded-full border border-border bg-background px-3 text-sm font-medium text-foreground outline-none focus-visible:ring-2 focus-visible:ring-primary" data-testid="course-center-filter">
                <option value="all">All Centers</option>
                {CENTER_CURRICULA.map((cur) => {
                  const c = ACADEMY_CENTERS.find((x) => x.slug === cur.center)!;
                  return <option key={c.slug} value={c.slug}>{shortCenter(c)}</option>;
                })}
              </select>
            </label>
            <label className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
              <ShieldCheck className="h-4 w-4" aria-hidden /> <span className="sr-only">Benchmark framework</span>
              <select value={framework} onChange={(e) => setFramework(e.target.value)} className="h-10 max-w-[15rem] rounded-full border border-border bg-background px-3 text-sm font-medium text-foreground outline-none focus-visible:ring-2 focus-visible:ring-primary" data-testid="course-framework-filter">
                <option value="all">All frameworks</option>
                {frameworkOptions.map((f) => <option key={f.key} value={f.key}>{f.short}</option>)}
              </select>
            </label>
            <div className="flex flex-wrap items-center gap-2 lg:col-span-3" role="group" aria-label="Filter by level">
              <Filter className="h-4 w-4 text-muted-foreground" aria-hidden />
              <button type="button" className={chip(level === "all")} aria-pressed={level === "all"} onClick={() => setLevel("all")}>All levels</button>
              {LEVELS.map((l) => (
                <button key={l} type="button" className={chip(level === l)} aria-pressed={level === l} onClick={() => setLevel(l)}>{l}</button>
              ))}
              {filtered && (
                <button type="button" onClick={reset} className="ml-auto text-xs font-semibold text-primary hover:underline">Clear all filters</button>
              )}
            </div>
          </div>

          <p className="mt-4 text-xs text-muted-foreground" aria-live="polite">Showing {results.length} of {published} courses</p>

          {results.length ? (
            <ul className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3" role="list">
              {results.map((c) => <li key={c.slug}><CourseCard course={c} /></li>)}
            </ul>
          ) : (
            <div className="mt-4 rounded-2xl border border-dashed border-border p-10 text-center">
              <p className="font-display text-lg font-semibold">No course matches these filters</p>
              <button type="button" onClick={reset} className="mt-3 text-sm font-semibold text-primary">Show all courses</button>
            </div>
          )}
        </section>

        <p className="mt-12 max-w-3xl border-t border-border pt-6 text-xs leading-relaxed text-muted-foreground">
          These pages publish each course&apos;s curriculum outline while it completes quality review under EPA-QAS-001. Course duration, prerequisites, credit
          equivalencies and credential status are confirmed in each course&apos;s master syllabus at final approval, before enrolment opens. {FRAMEWORK_DISCLAIMER}{" "}
          <SpaLink to={{ view: "academyCenter", academyCenterSlug: ACADEMY_CENTERS[0].slug }} onNavigate={() => { openAcademyCenter(ACADEMY_CENTERS[0].slug); window.scrollTo({ top: 0 }); }} className="font-semibold text-primary hover:underline">
            Start with the Centers
          </SpaLink>
          .
        </p>
      </div>
    </div>
  );
}

/* ───────────────────────────── /academy/<center>/<course> ───────────────────────────── */

export function AcademyCourseView({ slug }: { slug: string | null }) {
  const { setView, openAcademyCenter, openAcademyPolicy } = useApp();
  const open = useOpenCourse();
  const course = getAcademyCourse(slug);
  const [moduleTab, setModuleTab] = useState("0");
  const [prevSlug, setPrevSlug] = useState(slug);
  if (prevSlug !== slug) { setPrevSlug(slug); setModuleTab("0"); }

  if (!course) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-24 text-center">
        <h1 className="font-display text-3xl font-semibold">Course not found</h1>
        <SpaLink to={{ view: "academyCourses" }} onNavigate={() => setView("academyCourses")} className="mt-6 inline-flex items-center gap-2 text-sm font-medium text-primary">
          <ArrowLeft className="h-4 w-4" aria-hidden /> All flagship courses
        </SpaLink>
      </div>
    );
  }

  const { center } = course;
  const siblings = coursesOfCenter(center.slug);
  const i = siblings.indexOf(course);
  const prev = siblings[i - 1];
  const next = siblings[i + 1];
  const frameworks = frameworksOf(course.frameworks);
  const modules = courseModules(course);
  const benchmarks = course.benchmarks ?? [];
  const goCenter = () => { openAcademyCenter(center.slug); window.scrollTo({ top: 0 }); };
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success("Course link copied");
    } catch {
      toast.error("Could not copy the link");
    }
  };

  return (
    <div data-testid="academy-course">
      {/* Hero */}
      <section className="relative isolate overflow-hidden bg-[oklch(0.22_0.09_292)] text-white">
        <CourseArt course={course} center={center} priority className="course-art-hero absolute inset-0" sizes="100vw" />
        <div className="relative z-[2] mx-auto max-w-7xl px-4 pb-12 pt-8 sm:px-6 sm:pb-16 lg:px-8">
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-white/75">
            <SpaLink to={{ view: "academy" }} onNavigate={() => { setView("academy"); window.scrollTo({ top: 0 }); }} className="font-medium hover:text-white">Academy</SpaLink>
            <span aria-hidden>/</span>
            <SpaLink to={{ view: "academyCenter", academyCenterSlug: center.slug }} onNavigate={goCenter} className="font-medium hover:text-white">{shortCenter(center)}</SpaLink>
            <span aria-hidden>/</span>
            <span className="text-white/95" aria-current="page">{courseCode(course)}</span>
          </nav>

          <div className="mt-12 max-w-3xl">
            <p className="text-[0.7rem] font-semibold uppercase tracking-[0.22em] text-[oklch(0.86_0.09_82)]">Flagship course · {courseCode(course)}</p>
            <h1 className="mt-4 text-balance font-display text-4xl font-semibold leading-[1.08] sm:text-5xl">{course.title}</h1>
            <p className="mt-5 text-lg leading-relaxed text-white/85">{course.summary}</p>
            <ul className="mt-6 flex flex-wrap gap-2 text-xs font-semibold" role="list">
              <li className="academy-glass rounded-full px-3.5 py-1.5">{course.level}</li>
              <li className="academy-glass rounded-full px-3.5 py-1.5">{modules.length} modules</li>
              <li className="academy-glass rounded-full px-3.5 py-1.5">{shortCenter(center)}</li>
              <li className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/60 bg-amber-200/15 px-3.5 py-1.5 text-amber-100">
                <Clock className="h-3 w-3" aria-hidden /> Enrolment in preparation
              </li>
            </ul>
            <div className="mt-8 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => document.getElementById("course-curriculum")?.scrollIntoView({ behavior: "smooth" })}
                className="inline-flex h-11 items-center gap-2 rounded-full bg-[oklch(0.86_0.09_82)] px-6 text-sm font-semibold text-[oklch(0.22_0.09_292)] shadow-lg shadow-black/20 transition-transform hover:-translate-y-0.5"
              >
                Explore the curriculum <ArrowDown className="h-4 w-4" aria-hidden />
              </button>
              <SpaLink
                to={{ view: "contact" }}
                onNavigate={() => { setView("contact"); window.scrollTo({ top: 0 }); }}
                className="academy-glass inline-flex h-11 items-center gap-2 rounded-full px-6 text-sm font-semibold transition-colors hover:bg-white/15"
              >
                <Mail className="h-4 w-4" aria-hidden /> Register your interest
              </SpaLink>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[1fr_19rem] lg:gap-12 lg:px-8 lg:py-16">
        <div className="min-w-0 space-y-14">
          {/* Overview */}
          <section aria-labelledby="course-overview">
            <p className="eyebrow">Course overview</p>
            <h2 id="course-overview" className="mt-2 font-display text-3xl font-semibold">About this course</h2>
            <div className="academy-rule mt-4" aria-hidden />
            <p className="mt-6 text-lg leading-relaxed text-foreground/90">{course.description}</p>
          </section>

          {/* Outcomes */}
          <section aria-labelledby="course-outcomes">
            <p className="eyebrow">Learning outcomes</p>
            <h2 id="course-outcomes" className="mt-2 font-display text-3xl font-semibold">What you will be able to do</h2>
            <ol className="mt-6 grid gap-4 sm:grid-cols-2" role="list">
              {course.outcomes.map((o, n) => (
                <li key={o} className="flex gap-4 rounded-2xl border border-border bg-card p-5">
                  <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary"><Target className="h-4 w-4" aria-hidden /></span>
                  <div>
                    <p className="text-[0.65rem] font-semibold uppercase tracking-wider text-muted-foreground">Outcome {n + 1}</p>
                    <p className="mt-1 text-sm leading-relaxed">{o}</p>
                    <p className="mt-2 text-xs text-muted-foreground" data-testid={`outcome-modules-${n + 1}`}>
                      {(() => { const ms = outcomeModules(course, n + 1); return `Developed in module${ms.length > 1 ? "s" : ""} ${listNumbers(ms)}`; })()}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          {/* Curriculum */}
          <section aria-labelledby="course-curriculum-title" id="course-curriculum" className="scroll-mt-24">
            <p className="eyebrow">Curriculum</p>
            <h2 id="course-curriculum-title" className="mt-2 font-display text-3xl font-semibold">{moduleCountWord(modules.length)} modules</h2>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">
              {modules.length > CORE_MODULES
                ? `Four core modules from the official portfolio, then ${moduleCountWord(modules.length - CORE_MODULES).toLowerCase()} more modules that take the subject further. Select a module to see what it covers.`
                : "Select a module to see its official statement and what it covers. Modules run in sequence, each building on the last."}
            </p>
            <TabsPrimitive.Root value={moduleTab} onValueChange={setModuleTab} orientation="vertical" className="mt-6 grid gap-4 md:grid-cols-[16rem_1fr]">
              <TabsPrimitive.List aria-label="Course modules" className="relative flex gap-2 overflow-x-auto pb-1 md:flex-col md:overflow-visible md:pb-0">
                <span className="absolute bottom-6 left-[1.4rem] top-6 hidden w-px bg-border md:block" aria-hidden />
                {modules.map((m, n) => (
                  <TabsPrimitive.Trigger
                    key={m.title}
                    value={String(n)}
                    data-testid={`module-tab-${n + 1}`}
                    className={cn(
                      "group relative flex min-w-[12rem] flex-shrink-0 items-center gap-3 rounded-xl border border-transparent px-2 py-2.5 text-left outline-none transition-colors md:min-w-0",
                      "hover:bg-muted focus-visible:ring-2 focus-visible:ring-primary data-[state=active]:border-border data-[state=active]:bg-card data-[state=active]:shadow-sm",
                    )}
                  >
                    <span className="relative z-[1] flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full border-2 border-primary/30 bg-background font-display text-sm font-semibold text-primary group-data-[state=active]:border-primary group-data-[state=active]:bg-primary group-data-[state=active]:text-primary-foreground">
                      {n + 1}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[0.65rem] font-semibold uppercase tracking-wider text-muted-foreground">Module {n + 1}</span>
                      <span className="block text-sm font-semibold leading-snug">{m.title}</span>
                    </span>
                  </TabsPrimitive.Trigger>
                ))}
              </TabsPrimitive.List>
              {modules.map((m, n) => (
                <TabsPrimitive.Content key={m.title} value={String(n)} className="rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-primary">
                  <div className="paper-card h-full overflow-hidden rounded-2xl border border-border">
                    <img src={moduleImage(course, n)} alt="" width={800} height={450} loading="lazy" decoding="async" className="aspect-[16/6] w-full object-cover" />
                    <div className="p-6 sm:p-8">
                    <div className="flex items-center justify-between gap-3">
                      <p className="eyebrow">Module {n + 1} of {modules.length}</p>
                      <BookOpenCheck className="h-5 w-5 text-primary" aria-hidden />
                    </div>
                    <h3 className="mt-3 font-display text-2xl font-semibold">{m.title}</h3>
                    <div className="mt-5 rounded-xl border-l-4 border-[oklch(0.78_0.12_80)] bg-muted/40 p-4">
                      <p className="text-[0.65rem] font-semibold uppercase tracking-wider text-muted-foreground">{isExtendedModule(n) ? "Module scope" : "Official module statement"}</p>
                      <p className="mt-1.5 text-sm font-medium leading-relaxed">{m.topics}</p>
                    </div>
                    <p className="mt-5 text-base leading-relaxed text-foreground/85">{m.description}</p>
                    {moduleOutcomes(course, n).length > 0 && (
                      <p className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground" data-testid={`module-outcomes-${n + 1}`}>
                        <Target className="h-3.5 w-3.5 text-primary" aria-hidden />
                        {`Develops outcome${moduleOutcomes(course, n).length > 1 ? "s" : ""} ${listNumbers(moduleOutcomes(course, n))}${isExtendedModule(n) ? " (draft mapping, confirmed at approval)" : ""}`}
                      </p>
                    )}
                    <div className="mt-6 flex items-center justify-between border-t border-border pt-4">
                      <button type="button" disabled={n === 0} onClick={() => setModuleTab(String(n - 1))} className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary disabled:invisible">
                        <ArrowLeft className="h-3.5 w-3.5" aria-hidden /> Module {n}
                      </button>
                      <div className="flex gap-1.5" aria-hidden>
                        {modules.map((_, d) => <span key={d} className={cn("h-1.5 rounded-full", modules.length > 6 ? "w-3" : "w-6", d <= n ? "bg-primary" : "bg-muted")} />)}
                      </div>
                      <button type="button" disabled={n === modules.length - 1} onClick={() => setModuleTab(String(n + 1))} className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary disabled:invisible">
                        Module {n + 2} <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                      </button>
                    </div>
                    </div>
                  </div>
                </TabsPrimitive.Content>
              ))}
            </TabsPrimitive.Root>
          </section>

          {/* Benchmarks */}
          <section aria-labelledby="course-frameworks">
            <p className="eyebrow">Benchmarked against</p>
            <h2 id="course-frameworks" className="mt-2 font-display text-3xl font-semibold">Reference frameworks</h2>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">
              The international standards, guidelines and bodies of knowledge this course is designed against.
            </p>
            <ul className="mt-6 grid gap-4 sm:grid-cols-2" role="list">
              {frameworks.map((f) => <FrameworkCard key={f.key} fw={f} />)}
            </ul>
            {benchmarks.length > 0 && (
              <div className="mt-8 rounded-2xl border border-border bg-card p-5 sm:p-6" data-testid="course-benchmarks">
                <h3 className="font-display text-xl font-semibold">Further benchmarks</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">Standards, legal and regulatory bases, frameworks and models the added modules draw on.</p>
                <dl className="mt-5 grid gap-5 sm:grid-cols-2">
                  {BENCHMARK_TYPES.filter((t) => benchmarks.some((b) => b.type === t)).map((t) => (
                    <div key={t}>
                      <dt className="text-[0.65rem] font-semibold uppercase tracking-wider text-primary">{t === "Model" ? "Models and concepts" : t === "Legal basis" ? "Legal and regulatory bases" : `${t}s`}</dt>
                      <dd>
                        <ul className="mt-2 space-y-1.5 text-sm leading-snug" role="list">
                          {benchmarks.filter((b) => b.type === t).map((b) => (
                            <li key={b.name} className="flex gap-2"><Check className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-primary" aria-hidden /> {b.name}</li>
                          ))}
                        </ul>
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
            <p className="mt-4 text-xs leading-relaxed text-muted-foreground">{FRAMEWORK_DISCLAIMER}</p>
          </section>

          {/* Center courses */}
          <section aria-labelledby="course-siblings">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="eyebrow">Also in this Center</p>
                <h2 id="course-siblings" className="mt-2 font-display text-3xl font-semibold">{shortCenter(center)}</h2>
              </div>
              <SpaLink to={{ view: "academyCenter", academyCenterSlug: center.slug }} onNavigate={goCenter} className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
                All ten courses <ArrowRight className="h-4 w-4" aria-hidden />
              </SpaLink>
            </div>
            <ul className="mt-6 grid gap-5 sm:grid-cols-2" role="list">
              {[next, prev, ...siblings.filter((s) => s !== course && s !== next && s !== prev)].filter(Boolean).slice(0, 2).map((s) => (
                <li key={s!.slug}><CourseCard course={s!} showCenter={false} /></li>
              ))}
            </ul>
          </section>
        </div>

        {/* Sidebar */}
        <aside aria-label="Course details" className="space-y-6 lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-2xl border border-border bg-card p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Course details</p>
            <dl className="mt-4 space-y-3 text-sm">
              {[
                ["Code", courseCode(course)],
                ["Center", center.name],
                ["Level", course.level],
                ["Structure", modules.length > CORE_MODULES ? `${modules.length} modules (${CORE_MODULES} core, ${modules.length - CORE_MODULES} extended)` : `${modules.length} modules`],
                ["Delivery", "Self-paced online"],
                ["Access", "Free, with an optional paid International CPD Accredited Certificate"],
                ["Status", "Curriculum outline · under quality review (EPA-QAS-001)"],
                ["Enrolment", "Opens after final academic approval"],
                ["Study time", "About 20–35 notional hours over 6–8 weeks (design reference, confirmed at approval)"],
                ["Prerequisites", "Confirmed in the master syllabus at approval"],
                ["Support", "Academy team, through Contact the Academy"],
              ].map(([k, v]) => (
                <div key={k} className="grid grid-cols-[6.5rem_1fr] gap-2">
                  <dt className="text-muted-foreground">{k}</dt>
                  <dd className="font-medium">{v}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-5 grid gap-2">
              <SpaLink
                to={{ view: "contact" }}
                onNavigate={() => { setView("contact"); window.scrollTo({ top: 0 }); }}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
              >
                <Mail className="h-4 w-4" aria-hidden /> Contact the Academy
              </SpaLink>
              <button type="button" onClick={copyLink} className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-border px-4 text-sm font-semibold transition-colors hover:border-primary/50 hover:text-primary">
                <Link2 className="h-4 w-4" aria-hidden /> Copy course link
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground"><Route className="h-3.5 w-3.5" aria-hidden /> Learning pathway</p>
            <ol className="mt-3 space-y-0.5 border-l border-border" role="list">
              {siblings.map((s) => {
                const current = s.slug === course.slug;
                return (
                  <li key={s.slug}>
                    <SpaLink
                      to={{ view: "academyCourse", academyCourseSlug: s.slug }}
                      onNavigate={() => open(s.slug)}
                      aria-current={current ? "page" : undefined}
                      className={cn(
                        "-ml-px flex gap-2 border-l-2 py-1.5 pl-3 text-[0.8rem] leading-snug transition-colors",
                        current ? "border-primary font-semibold text-foreground" : "border-transparent text-muted-foreground hover:border-border hover:text-foreground",
                      )}
                    >
                      <span className="font-mono text-[0.7rem] opacity-70">{courseCode(s)}</span>
                      <span>{s.title}</span>
                    </SpaLink>
                  </li>
                );
              })}
            </ol>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground"><ShieldCheck className="h-3.5 w-3.5" aria-hidden /> Course record</p>
            <dl className="mt-3 space-y-2.5 text-[0.8rem]">
              {[
                ["Quality standard", "Reviewed against EPA-QAS-001 v1.0.1, December 2026"],
                ["Course team", "Course leader, authors and reviewers are named here at final approval"],
                ["Version", "Assigned at final approval, with release and next review dates"],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="text-muted-foreground">{k}</dt>
                  <dd className="font-medium">{v}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground"><BookOpenCheck className="h-3.5 w-3.5" aria-hidden /> Policies that apply</p>
            <ul className="mt-3 space-y-2.5 text-[0.8rem] leading-snug" role="list">
              {COURSE_POLICY_STATEMENTS.map((p) => (
                <li key={p.slug}>
                  <SpaLink
                    to={{ view: "academyPolicy", academyPolicySlug: p.slug }}
                    onNavigate={() => { openAcademyPolicy(p.slug); window.scrollTo({ top: 0 }); }}
                    className="font-semibold text-primary hover:underline"
                  >
                    {p.label}
                  </SpaLink>
                  <span className="block text-muted-foreground">{p.text}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-dashed border-border p-5 text-xs leading-relaxed text-muted-foreground">
            <p className="flex items-center gap-2 font-semibold text-foreground"><Award className="h-4 w-4 text-primary" aria-hidden /> About this outline</p>
            <p className="mt-2">
              This page publishes the course&apos;s curriculum outline while it completes quality review under EPA-QAS-001. Prerequisites, notional hours, assessment, credit equivalencies and credential status are confirmed in the master syllabus at final approval, before enrolment opens.
            </p>
            <p className="mt-2">
              Cover photo:{" "}
              <a href="https://unsplash.com/?utm_source=eleventh_press&utm_medium=referral" target="_blank" rel="noopener noreferrer" className="font-semibold text-primary hover:underline">Unsplash</a>
              {" "}(Unsplash Licence), as are the module photographs.
            </p>
          </div>
        </aside>
      </div>

      {/* Previous / next */}
      <nav className="mx-auto grid max-w-7xl gap-4 border-t border-border px-4 py-10 sm:grid-cols-2 sm:px-6 lg:px-8" aria-label="Previous and next course">
        {prev ? (
          <SpaLink to={{ view: "academyCourse", academyCourseSlug: prev.slug }} onNavigate={() => open(prev.slug)} className="academy-card group rounded-2xl border border-border bg-card p-5">
            <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"><ArrowLeft className="h-3.5 w-3.5" aria-hidden /> Previous course · {courseCode(prev)}</span>
            <span className="mt-1.5 block font-display text-lg font-semibold">{prev.title}</span>
          </SpaLink>
        ) : <span className="hidden sm:block" />}
        {next ? (
          <SpaLink to={{ view: "academyCourse", academyCourseSlug: next.slug }} onNavigate={() => open(next.slug)} className="academy-card group rounded-2xl border border-border bg-card p-5 sm:text-right">
            <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground sm:justify-end">Next course · {courseCode(next)} <ArrowRight className="h-3.5 w-3.5" aria-hidden /></span>
            <span className="mt-1.5 block font-display text-lg font-semibold">{next.title}</span>
          </SpaLink>
        ) : (
          <SpaLink to={{ view: "academyCourses" }} onNavigate={() => { setView("academyCourses"); window.scrollTo({ top: 0 }); }} className="academy-card group rounded-2xl border border-border bg-card p-5 sm:text-right">
            <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground sm:justify-end">Back to <ArrowRight className="h-3.5 w-3.5" aria-hidden /></span>
            <span className="mt-1.5 block font-display text-lg font-semibold">All flagship courses</span>
          </SpaLink>
        )}
      </nav>
    </div>
  );
}
