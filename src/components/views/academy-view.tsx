"use client";

/**
 * Academy (/academy) and its Centers (/academy/<slug>): the Eleventh Press
 * International Open Learning Resource Center. Content lives in
 * src/lib/academy.ts.
 *
 * Interactive parts: the Center explorer (search + subject filter), the
 * learning-format tabs, and on a Center page the A–E tabs, which follow
 * the URL hash (#courses … #programs) so a format can be linked directly.
 *
 * Honesty rule: no course, masterclass or resource is listed until it
 * exists. Until then a Center's formats carry an "In preparation" status.
 */

import { useEffect, useMemo, useState, type ComponentType } from "react";
import * as TabsPrimitive from "@radix-ui/react-tabs";
import {
  ArrowDown, ArrowLeft, ArrowRight, Award, BookOpen, Brain, Briefcase, Building2, Check, Clock,
  Cpu, Download, FlaskConical, Globe2, GraduationCap, Landmark, Laptop, Layers, Microscope, Minus,
  PenLine, PlayCircle, Route, Scale, School, Search, X,
} from "lucide-react";
import { SpaLink } from "@/components/spa-link";
import { PolicyLinkGrid } from "@/components/views/academy-policies-view";
import { CenterCurriculumSection, CourseArt, CourseCard } from "@/components/views/academy-courses-view";
import { ACADEMY_COURSES, FLAGSHIP_TOTAL, coursesOfCenter, getCenterCurriculum } from "@/lib/academy-courses";
import { useApp } from "@/lib/store";
import { cn } from "@/lib/utils";
import {
  ACADEMY, ACADEMY_CENTERS, ACADEMY_CLUSTERS, ACADEMY_FORMATS, academyAccessLabel, getAcademyCenter,
  type AcademyCenter, type AcademyCluster, type AcademyFormat, type AcademyIcon,
} from "@/lib/academy";

type Icon = ComponentType<{ className?: string; "aria-hidden"?: boolean }>;

const CENTER_ICONS: Record<AcademyIcon, Icon> = {
  microscope: Microscope,
  pen: PenLine,
  school: School,
  brain: Brain,
  briefcase: Briefcase,
  landmark: Landmark,
  cpu: Cpu,
  book: BookOpen,
  scale: Scale,
  laptop: Laptop,
};

const FORMAT_ICONS: Record<AcademyFormat["key"], Icon> = {
  courses: GraduationCap,
  masterclasses: PlayCircle,
  resources: Download,
  laboratories: FlaskConical,
  programs: Route,
};

const scrollToId = (id: string) =>
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

/* ───────────────────────────── shared pieces ───────────────────────────── */

function AccessLine({ format, className }: { format: AcademyFormat; className?: string }) {
  return (
    <p className={cn("flex items-start gap-2 text-sm font-medium leading-snug", className)}>
      {format.cpd ? <Award className="mt-0.5 h-4 w-4 flex-shrink-0" aria-hidden /> : <Check className="mt-0.5 h-4 w-4 flex-shrink-0" aria-hidden />}
      <span>{academyAccessLabel(format)}</span>
    </p>
  );
}

function SectionHeading({ id, eyebrow, title, lead }: { id: string; eyebrow: string; title: string; lead?: string }) {
  return (
    <div className="max-w-3xl">
      <p className="eyebrow">{eyebrow}</p>
      <h2 id={id} className="mt-2 text-balance font-display text-3xl font-semibold leading-tight sm:text-4xl">{title}</h2>
      <div className="academy-rule mt-4" aria-hidden />
      {lead && <p className="mt-4 text-base leading-relaxed text-muted-foreground">{lead}</p>}
    </div>
  );
}

/** Learning-format tabs: list on the left, detail on the right. */
function FormatTabs({ value, onValueChange, center }: { value: string; onValueChange: (v: string) => void; center?: AcademyCenter }) {
  return (
    <TabsPrimitive.Root value={value} onValueChange={onValueChange} orientation="vertical" className="grid gap-4 lg:grid-cols-[19rem_1fr] lg:gap-6">
      <TabsPrimitive.List aria-label="Learning formats" className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
        {ACADEMY_FORMATS.map((f) => {
          const FIcon = FORMAT_ICONS[f.key];
          return (
            <TabsPrimitive.Trigger
              key={f.key}
              value={f.key}
              data-testid={`format-tab-${f.key}`}
              className={cn(
                "group flex min-w-[12rem] flex-shrink-0 items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 text-left outline-none transition-colors lg:min-w-0",
                "hover:border-primary/40 focus-visible:ring-2 focus-visible:ring-primary",
                "data-[state=active]:border-primary data-[state=active]:bg-primary data-[state=active]:text-primary-foreground",
              )}
            >
              <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg border border-current/25 opacity-90">
                <FIcon className="h-4 w-4" aria-hidden />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold leading-tight">{f.title}</span>
                <span className="mt-0.5 block text-xs opacity-75">
                  {f.mode}
                </span>
              </span>
            </TabsPrimitive.Trigger>
          );
        })}
      </TabsPrimitive.List>

      {ACADEMY_FORMATS.map((f) => {
        const FIcon = FORMAT_ICONS[f.key];
        return (
          <TabsPrimitive.Content key={f.key} value={f.key} className="outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-2xl">
            <div className="paper-card relative overflow-hidden rounded-2xl border border-border p-6 sm:p-8">
              <div className="relative">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <FIcon className="h-5 w-5" aria-hidden />
                  </span>
                  <p className="eyebrow">Learning format</p>
                  {center && (
                    <span className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-[0.7rem] font-semibold uppercase tracking-wider text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200">
                      <Clock className="h-3 w-3" aria-hidden /> In preparation
                    </span>
                  )}
                </div>
                <h3 className="mt-5 font-display text-2xl font-semibold sm:text-3xl">
                  {center ? `${f.title} in ${center.name.replace(/^Center of /, "")}` : f.title}
                </h3>
                <p className="mt-3 max-w-2xl text-base leading-relaxed text-foreground/85">{f.description}</p>

                <div className="mt-6 grid gap-6 sm:grid-cols-2">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">What it includes</p>
                    <ul className="mt-3 space-y-2" role="list">
                      {f.includes.map((item) => (
                        <li key={item} className="flex items-start gap-2 text-sm">
                          <Check className="mt-0.5 h-4 w-4 flex-shrink-0 text-primary" aria-hidden /> {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="space-y-4">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Delivery</p>
                      <p className="mt-2 text-sm font-medium">{f.mode}</p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Access</p>
                      <AccessLine format={f} className="mt-2 text-primary" />
                    </div>
                  </div>
                </div>

                {center && (
                  <p className="mt-6 border-t border-border pt-4 text-sm leading-relaxed text-muted-foreground">
                    The first {f.title.toLowerCase()} for this Center are being prepared. They will appear here when they open, on the access terms above.
                  </p>
                )}
              </div>
            </div>
          </TabsPrimitive.Content>
        );
      })}
    </TabsPrimitive.Root>
  );
}

/* ───────────────────────────── /academy ───────────────────────────── */

function CenterCard({ center }: { center: AcademyCenter }) {
  const { openAcademyCenter } = useApp();
  const Icon = CENTER_ICONS[center.icon];
  const courseCount = coursesOfCenter(center.slug).length;
  return (
    <SpaLink
      to={{ view: "academyCenter", academyCenterSlug: center.slug }}
      onNavigate={() => { openAcademyCenter(center.slug); window.scrollTo({ top: 0 }); }}
      className="academy-card paper-card group flex h-full flex-col overflow-hidden rounded-2xl border border-border outline-none focus-visible:ring-2 focus-visible:ring-primary"
      data-testid={`academy-center-${center.slug}`}
    >
      <CourseArt center={center} className="h-36 flex-shrink-0" sizes="(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw">
        <div className="flex h-full items-end justify-between p-4 text-white">
          <span className="academy-glass flex h-11 w-11 items-center justify-center rounded-xl text-[oklch(0.86_0.09_82)]">
            <Icon className="h-5 w-5" aria-hidden />
          </span>
          <span className="font-display text-3xl font-semibold text-white/90">{center.number}</span>
        </div>
      </CourseArt>
      <div className="flex flex-1 flex-col p-6 pt-5">
      <p className="text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-muted-foreground">{center.cluster}</p>
      <h3 className="mt-1.5 font-display text-xl font-semibold leading-snug">{center.name}</h3>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{center.summary}</p>
      <ul className="mt-4 flex flex-wrap gap-1.5" role="list" aria-label="Subject areas">
        {center.focus.map((f) => (
          <li key={f} className="rounded-full bg-muted px-2.5 py-0.5 text-[0.7rem] font-medium text-foreground/80">{f}</li>
        ))}
      </ul>
      <span className="mt-auto flex items-center justify-between pt-5 text-sm font-semibold text-primary">
        <span className="text-xs font-medium text-muted-foreground">{courseCount ? `${courseCount} flagship courses` : "Curriculum publishing"}</span>
        <span className="inline-flex items-center gap-1.5">Enter the Center <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden /></span>
      </span>
      </div>
    </SpaLink>
  );
}

function CenterExplorer() {
  const [query, setQuery] = useState("");
  const [cluster, setCluster] = useState<AcademyCluster | "all">("all");
  const centers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ACADEMY_CENTERS.filter(
      (c) =>
        (cluster === "all" || c.cluster === cluster) &&
        (!q || [c.name, c.summary, ...c.focus, ...coursesOfCenter(c.slug).map((k) => k.title)].some((t) => t.toLowerCase().includes(q))),
    );
  }, [query, cluster]);

  const chip = (active: boolean) =>
    cn(
      "flex-shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary",
      active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground/80 hover:border-primary/40",
    );

  return (
    <>
      <div className="mt-8 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filter by subject">
          <button type="button" className={chip(cluster === "all")} aria-pressed={cluster === "all"} onClick={() => setCluster("all")}>
            All Centers
          </button>
          {ACADEMY_CLUSTERS.map((c) => (
            <button key={c} type="button" className={chip(cluster === c)} aria-pressed={cluster === c} onClick={() => setCluster(c)}>
              {c}
            </button>
          ))}
        </div>
        <label className="relative block w-full lg:w-72">
          <span className="sr-only">Search Centers and subjects</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search subjects, e.g. statistics"
            className="h-10 w-full rounded-full border border-border bg-card pl-9 pr-9 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary"
            data-testid="academy-search"
          />
          {query && (
            <button type="button" onClick={() => setQuery("")} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted-foreground hover:text-foreground" aria-label="Clear search">
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </label>
      </div>

      <p className="mt-4 text-xs text-muted-foreground" aria-live="polite">
        Showing {centers.length} of {ACADEMY_CENTERS.length} Centers
      </p>

      {centers.length ? (
        <ul className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3" role="list">
          {centers.map((c) => (
            <li key={c.slug}>
              <CenterCard center={c} />
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-4 rounded-2xl border border-dashed border-border p-10 text-center">
          <p className="font-display text-lg font-semibold">No Center matches “{query}”</p>
          <button type="button" onClick={() => { setQuery(""); setCluster("all"); }} className="mt-3 text-sm font-semibold text-primary">
            Show all Centers
          </button>
        </div>
      )}
    </>
  );
}

/** Format × access matrix. */
function AccessMatrix() {
  const cell = (on: boolean, label: string) => (
    <td className="px-4 py-4 text-center">
      {on ? <Check className="mx-auto h-5 w-5 text-primary" aria-label={label} /> : <Minus className="mx-auto h-4 w-4 text-muted-foreground/50" aria-label="Not offered" />}
    </td>
  );
  return (
    <div className="mt-8 overflow-x-auto rounded-2xl border border-border bg-card">
      <table className="w-full min-w-[40rem] text-sm">
        <caption className="sr-only">Access and certification by learning format</caption>
        <thead>
          <tr className="border-b border-border bg-muted/50 text-left text-xs uppercase tracking-wider text-muted-foreground">
            <th scope="col" className="px-4 py-3 font-semibold">Format</th>
            <th scope="col" className="px-4 py-3 text-center font-semibold">Free access</th>
            <th scope="col" className="px-4 py-3 text-center font-semibold">Premium tier</th>
            <th scope="col" className="px-4 py-3 text-center font-semibold">Optional paid CPD certificate</th>
          </tr>
        </thead>
        <tbody>
          {ACADEMY_FORMATS.map((f) => (
            <tr key={f.key} className="border-b border-border last:border-0">
              <th scope="row" className="px-4 py-4 text-left font-medium">
                {f.title}
              </th>
              {cell(true, "Free access")}
              {cell(f.access === "free-premium", "Premium tier available")}
              {cell(f.cpd, "Optional paid International CPD Accredited Certificate")}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const JOURNEY = [
  { icon: BookOpen, title: "Learn", formats: "Courses · Masterclasses · Resources", text: "Study at your own pace with open courses, expert masterclasses and downloadable resources." },
  { icon: FlaskConical, title: "Practise", formats: "Learning laboratories", text: "Build skill in the learning laboratories with calculators, simulations and guided exercises." },
  { icon: Layers, title: "Apply", formats: "Professional programs", text: "Follow a structured program with assessments and projects that put the learning to work." },
  { icon: Award, title: "Certify", formats: "Optional CPD certificate", text: "Add an International CPD Accredited Certificate where one is offered, for a fee." },
];

/** One course from each published Center, first three, for the Academy page. */
const FEATURED = [...new Set(ACADEMY_COURSES.map((c) => c.center.slug))]
  .flatMap((slug) => coursesOfCenter(slug).slice(0, 2))
  .slice(0, 3);

export function AcademyView() {
  const { setView, openAcademyPolicy } = useApp();
  const [format, setFormat] = useState<string>("courses");

  return (
    <div data-testid="academy">
      {/* Hero */}
      <section className="academy-hero">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 pb-14 pt-14 sm:px-6 sm:pt-20 lg:grid-cols-[1.35fr_1fr] lg:items-center lg:gap-14 lg:px-8 lg:pb-20">
          <div>
            <p className="academy-eyebrow">Eleventh Press Academy</p>
            <h1 className="mt-4 text-balance font-display text-4xl font-semibold leading-[1.08] sm:text-5xl lg:text-[3.6rem]">
              {ACADEMY.name}
            </h1>
            <p className="academy-muted mt-5 max-w-2xl text-balance text-lg leading-relaxed sm:text-xl">{ACADEMY.tagline}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => scrollToId("academy-centers")}
                className="inline-flex h-11 items-center gap-2 rounded-full bg-[oklch(0.86_0.09_82)] px-6 text-sm font-semibold text-[oklch(0.22_0.09_292)] shadow-lg shadow-black/20 transition-transform hover:-translate-y-0.5"
              >
                Explore the Centers <ArrowDown className="h-4 w-4" aria-hidden />
              </button>
              <button
                type="button"
                onClick={() => scrollToId("academy-formats")}
                className="academy-glass inline-flex h-11 items-center gap-2 rounded-full px-6 text-sm font-semibold transition-colors hover:bg-white/15"
              >
                How learning works
              </button>
            </div>
          </div>

          {/* Formats at a glance */}
          <div className="academy-glass rounded-2xl p-5 sm:p-6">
            <p className="academy-eyebrow">In every Center</p>
            <ol className="mt-4 space-y-1" role="list">
              {ACADEMY_FORMATS.map((f) => {
                const FIcon = FORMAT_ICONS[f.key];
                return (
                  <li key={f.key}>
                    <button
                      type="button"
                      onClick={() => { setFormat(f.key); scrollToId("academy-formats"); }}
                      className="flex w-full items-center gap-3 rounded-lg px-2 py-2.5 text-left transition-colors hover:bg-white/10"
                    >
                      <FIcon className="academy-gold h-4 w-4 flex-shrink-0" aria-hidden />
                      <span className="flex-1 text-sm font-medium">{f.title}</span>
                      <span className="academy-muted text-[0.65rem] font-semibold uppercase tracking-wider">{f.access === "free-premium" ? "Free + premium" : "Free"}</span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>

        {/* Key facts */}
        <div className="border-t border-white/10">
          <dl className="mx-auto grid max-w-7xl grid-cols-2 px-4 sm:px-6 lg:grid-cols-4 lg:px-8">
            {[
              { k: "Centers", v: String(ACADEMY_CENTERS.length), icon: Building2 },
              { k: "Flagship courses", v: String(FLAGSHIP_TOTAL), icon: GraduationCap },
              { k: "Access to learning", v: "Free", icon: Check },
              { k: "Individuals & institutions", v: "Worldwide", icon: Globe2 },
            ].map(({ k, v, icon: KIcon }, i) => (
              <div key={k} className={cn("flex items-center gap-3 py-5", i % 2 === 1 && "pl-4 sm:pl-6", i > 0 && "lg:border-l lg:border-white/10 lg:pl-6", i >= 2 && "border-t border-white/10 lg:border-t-0")}>
                <KIcon className="academy-gold h-5 w-5 flex-shrink-0" aria-hidden />
                <div>
                  <dd className="font-display text-2xl font-semibold leading-none">{v}</dd>
                  <dt className="academy-muted mt-1 text-xs">{k}</dt>
                </div>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Mission */}
        <section className="py-16 sm:py-20" aria-labelledby="academy-mission">
          <div className="grid gap-6 lg:grid-cols-[14rem_1fr] lg:gap-12">
            <div>
              <p className="eyebrow" id="academy-mission">Our mission</p>
              <div className="academy-rule mt-4" aria-hidden />
            </div>
            <blockquote className="text-balance font-display text-2xl leading-snug text-foreground sm:text-3xl lg:text-[2.1rem]">
              {ACADEMY.mission}
            </blockquote>
          </div>
        </section>

        {/* Centers */}
        <section className="scroll-mt-24 border-t border-border py-16 sm:py-20" id="academy-centers" aria-labelledby="academy-centers-title">
          <SectionHeading
            id="academy-centers-title"
            eyebrow="The Learning Resource Center"
            title="Ten Centers, one open academy"
            lead="Each Center brings together courses, masterclasses, resources, laboratories and programs in its field. Filter by subject or search for a topic."
          />
          <CenterExplorer />
        </section>

        {/* Flagship courses */}
        <section className="border-t border-border py-16 sm:py-20" aria-labelledby="academy-flagship">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <SectionHeading
              id="academy-flagship"
              eyebrow="Flagship curriculum"
              title={`${FLAGSHIP_TOTAL} flagship courses`}
              lead="Ten courses in every Center, each organised into four modules and benchmarked against international frameworks such as PRISMA 2020, COPE, UNESCO and OECD standards."
            />
            <SpaLink
              to={{ view: "academyCourses" }}
              onNavigate={() => { setView("academyCourses"); window.scrollTo({ top: 0 }); }}
              className="inline-flex h-10 w-fit flex-shrink-0 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
              data-testid="academy-course-catalogue-link"
            >
              Browse the course catalogue <ArrowRight className="h-4 w-4" aria-hidden />
            </SpaLink>
          </div>
          <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3" role="list">
            {FEATURED.map((c) => <li key={c.slug}><CourseCard course={c} /></li>)}
          </ul>
        </section>

        {/* Formats */}
        <section className="scroll-mt-24 border-t border-border py-16 sm:py-20" id="academy-formats" aria-labelledby="academy-formats-title">
          <SectionHeading
            id="academy-formats-title"
            eyebrow="How learning works"
            title="Five ways to learn, in every Center"
            lead="From a single self-paced module to a full professional pathway. Select a format to see what it includes and how it is accessed."
          />
          <div className="mt-8">
            <FormatTabs value={format} onValueChange={setFormat} />
          </div>
        </section>

        {/* Journey */}
        <section className="border-t border-border py-16 sm:py-20" aria-labelledby="academy-journey">
          <SectionHeading id="academy-journey" eyebrow="Your learning journey" title="Learn, practise, apply, certify" />
          <ol className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-4" role="list">
            {JOURNEY.map(({ icon: JIcon, title, formats, text }, i) => (
              <li key={title} className="relative rounded-2xl border border-border bg-card p-6">
                <div className="flex items-center justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                    <JIcon className="h-5 w-5" aria-hidden />
                  </span>
                  <span className="font-display text-sm font-semibold text-muted-foreground">0{i + 1}</span>
                </div>
                <h3 className="mt-5 font-display text-xl font-semibold">{title}</h3>
                <p className="mt-1 text-[0.7rem] font-semibold uppercase tracking-wider text-primary">{formats}</p>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{text}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Access matrix */}
        <section className="border-t border-border py-16 sm:py-20" aria-labelledby="academy-access">
          <SectionHeading
            id="academy-access"
            eyebrow="Access & certification"
            title="Open by default"
            lead="Learning is free in every format. Certificates are optional: learners who want formal recognition can add a paid International CPD Accredited Certificate where one is offered."
          />
          <AccessMatrix />
        </section>

        {/* Policies */}
        <section className="border-t border-border py-16 sm:py-20" aria-labelledby="academy-policies">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <SectionHeading
              id="academy-policies"
              eyebrow="Governance & quality"
              title="Policies you can rely on"
              lead="Ten published policies, benchmarked against international standards, govern integrity, AI use, assessment, accessibility, privacy and how certificates are verified."
            />
            <SpaLink
              to={{ view: "academyPolicy", academyPolicySlug: null }}
              onNavigate={() => { openAcademyPolicy(null); window.scrollTo({ top: 0 }); }}
              className="inline-flex h-10 w-fit flex-shrink-0 items-center gap-2 rounded-full border border-border bg-card px-5 text-sm font-semibold transition-colors hover:border-primary/50 hover:text-primary"
            >
              The policy framework <ArrowRight className="h-4 w-4" aria-hidden />
            </SpaLink>
          </div>
          <PolicyLinkGrid />
        </section>
      </div>

      {/* Institutions */}
      <section className="academy-hero">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-14 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          <div className="max-w-2xl">
            <p className="academy-eyebrow">For individuals and institutions worldwide</p>
            <h2 className="mt-3 text-balance font-display text-3xl font-semibold leading-tight sm:text-4xl">
              Bring open learning to your institution
            </h2>
            <p className="academy-muted mt-3 text-base leading-relaxed">
              Universities, schools, research organizations and professional bodies can talk to us about using the Academy with their learners.
            </p>
          </div>
          <SpaLink
            to={{ view: "contact" }}
            onNavigate={() => { setView("contact"); window.scrollTo({ top: 0 }); }}
            className="inline-flex h-11 w-fit flex-shrink-0 items-center gap-2 rounded-full bg-[oklch(0.86_0.09_82)] px-6 text-sm font-semibold text-[oklch(0.22_0.09_292)] shadow-lg shadow-black/20 transition-transform hover:-translate-y-0.5"
          >
            Contact the Academy <ArrowRight className="h-4 w-4" aria-hidden />
          </SpaLink>
        </div>
      </section>
    </div>
  );
}

/* ───────────────────────────── /academy/<center> ───────────────────────────── */

const FORMAT_KEYS = ACADEMY_FORMATS.map((f) => f.key as string);
const formatFromHash = () => {
  const h = typeof window === "undefined" ? "" : window.location.hash.slice(1);
  return FORMAT_KEYS.includes(h) ? h : "courses";
};

export function AcademyCenterView() {
  const { academyCenterSlug, setView, openAcademyCenter } = useApp();
  const center = getAcademyCenter(academyCenterSlug);
  const [format, setFormat] = useState<string>("courses");

  // The tab follows the URL hash, so /academy/<center>#laboratories opens that format.
  useEffect(() => {
    const sync = () => setFormat(formatFromHash());
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, [academyCenterSlug]);

  const selectFormat = (key: string) => {
    setFormat(key);
    window.history.replaceState(null, "", `${window.location.pathname}#${key}`);
  };

  if (!center) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-24 text-center">
        <h1 className="font-display text-3xl font-semibold">Center not found</h1>
        <SpaLink to={{ view: "academy" }} onNavigate={() => setView("academy")} className="mt-6 inline-flex items-center gap-2 text-sm font-medium text-primary">
          <ArrowLeft className="h-4 w-4" aria-hidden /> All Centers
        </SpaLink>
      </div>
    );
  }

  const Icon = CENTER_ICONS[center.icon];
  const curriculum = getCenterCurriculum(center.slug);
  const index = ACADEMY_CENTERS.indexOf(center);
  const prev = ACADEMY_CENTERS[index - 1];
  const next = ACADEMY_CENTERS[index + 1];
  const go = (slug: string) => { openAcademyCenter(slug); window.scrollTo({ top: 0 }); };

  return (
    <div data-testid="academy-center">
      {/* Hero */}
      <section className="academy-hero">
        <CourseArt center={center} priority className="course-art-hero absolute inset-0 -z-[1] opacity-90" sizes="100vw" />
        <div className="relative mx-auto max-w-7xl px-4 pb-12 pt-8 sm:px-6 sm:pb-16 lg:px-8">
          <nav aria-label="Breadcrumb" className="academy-muted flex flex-wrap items-center gap-1.5 text-xs">
            <SpaLink to={{ view: "academy" }} onNavigate={() => setView("academy")} className="font-medium hover:text-white">
              Academy
            </SpaLink>
            <span aria-hidden>/</span>
            <span className="text-white/95" aria-current="page">{center.name.replace(/^Center of /, "")}</span>
          </nav>

          <div className="mt-10 grid gap-8 lg:grid-cols-[auto_1fr] lg:items-end lg:gap-12">
            <div className="flex items-center">
              <span className="academy-glass academy-gold flex h-20 w-20 items-center justify-center rounded-3xl sm:h-24 sm:w-24">
                <Icon className="h-10 w-10 sm:h-12 sm:w-12" aria-hidden />
              </span>
            </div>
            <div>
              <p className="academy-eyebrow">{center.cluster}</p>
              <h1 className="mt-3 text-balance font-display text-4xl font-semibold leading-[1.1] sm:text-5xl">{center.name}</h1>
            </div>
          </div>
          <p className="academy-muted mt-6 max-w-3xl text-lg leading-relaxed">{center.summary}</p>
          <ul className="mt-6 flex flex-wrap gap-2" role="list" aria-label="Subject areas">
            {center.focus.map((f) => (
              <li key={f} className="academy-glass rounded-full px-3.5 py-1.5 text-xs font-medium">{f}</li>
            ))}
          </ul>
          {curriculum && (
            <button
              type="button"
              onClick={() => scrollToId("flagship-courses")}
              className="mt-8 inline-flex h-11 items-center gap-2 rounded-full bg-[oklch(0.86_0.09_82)] px-6 text-sm font-semibold text-[oklch(0.22_0.09_292)] shadow-lg shadow-black/20 transition-transform hover:-translate-y-0.5"
            >
              View the ten flagship courses <ArrowDown className="h-4 w-4" aria-hidden />
            </button>
          )}
        </div>
      </section>

      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[1fr_17rem] lg:gap-12 lg:px-8 lg:py-16">
        <div className="min-w-0 space-y-16">
        <CenterCurriculumSection center={center} />

        {/* Formats */}
        <section aria-labelledby="center-formats" className="min-w-0">
          <p className="eyebrow">Learning formats</p>
          <h2 id="center-formats" className="mt-2 font-display text-3xl font-semibold">What this Center offers</h2>
          <div className="academy-rule mt-4" aria-hidden />
          <div className="mt-8">
            <FormatTabs value={format} onValueChange={selectFormat} center={center} />
          </div>
        </section>
        </div>

        {/* All Centers */}
        <aside aria-label="All Centers" className="lg:sticky lg:top-24 lg:self-start">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">All Centers</p>
          <ol className="mt-3 space-y-0.5 border-l border-border" role="list">
            {ACADEMY_CENTERS.map((c) => {
              const current = c.slug === center.slug;
              return (
                <li key={c.slug}>
                  <SpaLink
                    to={{ view: "academyCenter", academyCenterSlug: c.slug }}
                    onNavigate={() => go(c.slug)}
                    aria-current={current ? "page" : undefined}
                    className={cn(
                      "-ml-px flex gap-2 border-l-2 py-1.5 pl-3 text-sm transition-colors",
                      current ? "border-primary font-semibold text-foreground" : "border-transparent text-muted-foreground hover:border-border hover:text-foreground",
                    )}
                  >
                    <span>{c.name.replace(/^Center of /, "")}</span>
                  </SpaLink>
                </li>
              );
            })}
          </ol>
        </aside>
      </div>

      {/* Previous / next */}
      <nav className="mx-auto grid max-w-7xl gap-4 border-t border-border px-4 py-10 sm:grid-cols-2 sm:px-6 lg:px-8" aria-label="Previous and next Center">
        {prev ? (
          <SpaLink
            to={{ view: "academyCenter", academyCenterSlug: prev.slug }}
            onNavigate={() => go(prev.slug)}
            className="academy-card group rounded-2xl border border-border bg-card p-5"
          >
            <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"><ArrowLeft className="h-3.5 w-3.5" aria-hidden /> Previous Center</span>
            <span className="mt-1.5 block font-display text-lg font-semibold">{prev.name}</span>
          </SpaLink>
        ) : <span className="hidden sm:block" />}
        {next ? (
          <SpaLink
            to={{ view: "academyCenter", academyCenterSlug: next.slug }}
            onNavigate={() => go(next.slug)}
            className="academy-card group rounded-2xl border border-border bg-card p-5 sm:text-right"
          >
            <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground sm:justify-end">Next Center <ArrowRight className="h-3.5 w-3.5" aria-hidden /></span>
            <span className="mt-1.5 block font-display text-lg font-semibold">{next.name}</span>
          </SpaLink>
        ) : (
          <SpaLink
            to={{ view: "academy" }}
            onNavigate={() => { setView("academy"); window.scrollTo({ top: 0 }); }}
            className="academy-card group rounded-2xl border border-border bg-card p-5 sm:text-right"
          >
            <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground sm:justify-end">Back to <ArrowRight className="h-3.5 w-3.5" aria-hidden /></span>
            <span className="mt-1.5 block font-display text-lg font-semibold">All Centers</span>
          </SpaLink>
        )}
      </nav>
    </div>
  );
}
