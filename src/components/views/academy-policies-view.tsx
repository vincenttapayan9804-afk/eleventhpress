"use client";

/**
 * Academy policies: /academy/policies (the framework and the ten policies)
 * and /academy/policies/<slug> (one policy). Content lives in
 * src/lib/academy-policies.ts.
 *
 * The slug comes in as a prop rather than from the store so the server can
 * render a policy's full text for a direct visit (SpaShell passes the
 * URL's slug until the client has applied the route).
 *
 * Interactive parts: on the index, search and an audience filter over the
 * policies and a searchable standards index; on a policy page, a contents
 * list that follows the reader's position, the official branded PDF edition and copy link.
 */

import { useEffect, useMemo, useState, type ComponentType } from "react";
import {
  Accessibility, ArrowLeft, ArrowRight, BadgeCheck, CalendarClock, Check, ChevronDown, Copyright, Cpu, FileCheck,
  Gavel, LayoutList, Link2, LockKeyhole, Mail, FileDown, Quote, Scale, Search, ShieldCheck, UserCheck, Users, X,
} from "lucide-react";
import { SpaLink } from "@/components/spa-link";
import { useApp } from "@/lib/store";
import { openContact } from "@/lib/contact-store";
import { cn } from "@/lib/utils";
import { ACADEMY } from "@/lib/academy";
import {
  ACADEMY_POLICIES, ACADEMY_POLICY_FRAMEWORK, academyPolicyNextReview, academyPolicyPdfPath, getAcademyPolicy,
  type AcademyPolicy, type AcademyPolicyIcon, type PolicySection,
} from "@/lib/academy-policies";

type Icon = ComponentType<{ className?: string; "aria-hidden"?: boolean }>;

const POLICY_ICONS: Record<AcademyPolicyIcon, Icon> = {
  integrity: ShieldCheck,
  ai: Cpu,
  citation: Quote,
  course: LayoutList,
  appeals: Gavel,
  accessibility: Accessibility,
  copyright: Copyright,
  privacy: LockKeyhole,
  instructor: UserCheck,
  credential: BadgeCheck,
};

const F = ACADEMY_POLICY_FRAMEWORK;

const reviewLabel = (months: number) => (months === 12 ? "Reviewed annually" : `Reviewed every ${months} months`);

/** Every standard cited, once, with the policies that cite it. */
const STANDARDS_INDEX = (() => {
  const byName = new Map<string, { name: string; source: string; policies: AcademyPolicy[] }>();
  for (const p of ACADEMY_POLICIES) {
    for (const s of p.standards) {
      const entry = byName.get(s.name) ?? { name: s.name, source: s.source, policies: [] };
      entry.policies.push(p);
      byName.set(s.name, entry);
    }
  }
  return [...byName.values()].sort((a, b) => b.policies.length - a.policies.length || a.name.localeCompare(b.name));
})();

const AUDIENCES = ["Learners", "Instructors", "Contributors", "Assessors"] as const;

function usePolicyNav() {
  const { openAcademyPolicy, setView } = useApp();
  return {
    toPolicy: (slug: string | null) => { openAcademyPolicy(slug); window.scrollTo({ top: 0 }); },
    toAcademy: () => { setView("academy"); window.scrollTo({ top: 0 }); },
  };
}

export function AcademyPolicyView({ slug }: { slug: string | null }) {
  if (!slug) return <PoliciesIndex />;
  const policy = getAcademyPolicy(slug);
  return policy ? <PolicyPage key={policy.slug} policy={policy} /> : <PolicyNotFound />;
}

/* ───────────────────────────── shared pieces ───────────────────────────── */

function Breadcrumb({ policy }: { policy?: AcademyPolicy }) {
  const nav = usePolicyNav();
  return (
    <nav aria-label="Breadcrumb" className="academy-muted flex flex-wrap items-center gap-1.5 text-xs print:hidden">
      <SpaLink to={{ view: "academy" }} onNavigate={nav.toAcademy} className="font-medium hover:text-white">Academy</SpaLink>
      <span aria-hidden>/</span>
      {policy ? (
        <>
          <SpaLink to={{ view: "academyPolicy", academyPolicySlug: null }} onNavigate={() => nav.toPolicy(null)} className="font-medium hover:text-white">
            Policies
          </SpaLink>
          <span aria-hidden>/</span>
          <span className="text-white/95" aria-current="page">{policy.short}</span>
        </>
      ) : (
        <span className="text-white/95" aria-current="page">Policies</span>
      )}
    </nav>
  );
}

function PolicyCard({ policy }: { policy: AcademyPolicy }) {
  const nav = usePolicyNav();
  const PIcon = POLICY_ICONS[policy.icon];
  return (
    <SpaLink
      to={{ view: "academyPolicy", academyPolicySlug: policy.slug }}
      onNavigate={() => nav.toPolicy(policy.slug)}
      className="academy-card group flex h-full flex-col rounded-2xl border border-border bg-card p-6"
      data-testid={`policy-card-${policy.slug}`}
    >
      <div className="flex items-start justify-between gap-4">
        <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <PIcon className="h-5 w-5" aria-hidden />
        </span>
        <ArrowRight className="mt-1 h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden />
      </div>
      <h3 className="mt-5 font-display text-xl font-semibold leading-snug">{policy.title}</h3>
      <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">{policy.summary}</p>
      <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-border pt-4 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5"><Scale className="h-3.5 w-3.5" aria-hidden />{policy.standards.length} standards</span>
        <span className="inline-flex items-center gap-1.5"><CalendarClock className="h-3.5 w-3.5" aria-hidden />{reviewLabel(policy.reviewMonths)}</span>
      </div>
    </SpaLink>
  );
}

function ContactButton({ policy, className }: { policy: AcademyPolicy; className?: string }) {
  return (
    <button
      type="button"
      onClick={() => openContact(policy.contact, { subject: policy.title })}
      className={cn("inline-flex h-10 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90", className)}
    >
      <Mail className="h-4 w-4" aria-hidden /> {policy.contactLabel}
    </button>
  );
}

/** Compact links to every policy, for the Academy overview page. */
export function PolicyLinkGrid() {
  const nav = usePolicyNav();
  return (
    <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-5" role="list">
      {ACADEMY_POLICIES.map((p) => {
        const PIcon = POLICY_ICONS[p.icon];
        return (
          <li key={p.slug}>
            <SpaLink
              to={{ view: "academyPolicy", academyPolicySlug: p.slug }}
              onNavigate={() => nav.toPolicy(p.slug)}
              className="academy-card flex h-full items-center gap-3 rounded-xl border border-border bg-card p-4 text-sm font-medium"
            >
              <PIcon className="h-4 w-4 flex-shrink-0 text-primary" aria-hidden />
              <span>{p.short}</span>
            </SpaLink>
          </li>
        );
      })}
    </ul>
  );
}

/* ───────────────────────────── /academy/policies ───────────────────────────── */

function PoliciesIndex() {
  const [query, setQuery] = useState("");
  const [audience, setAudience] = useState<string | null>(null);
  const [showAllStandards, setShowAllStandards] = useState(false);
  const [standardsQuery, setStandardsQuery] = useState("");

  const q = query.trim().toLowerCase();
  const policies = useMemo(
    () =>
      ACADEMY_POLICIES.filter((p) => {
        if (audience && !p.appliesTo.some((a) => a.startsWith(audience))) return false;
        if (!q) return true;
        const hay = [p.title, p.summary, ...p.appliesTo, ...p.standards.map((s) => `${s.name} ${s.source}`), ...p.sections.map((s) => s.title)]
          .join(" ")
          .toLowerCase();
        return hay.includes(q);
      }),
    [q, audience],
  );

  const sq = standardsQuery.trim().toLowerCase();
  const standards = STANDARDS_INDEX.filter((s) => !sq || `${s.name} ${s.source}`.toLowerCase().includes(sq));
  const shownStandards = showAllStandards || sq ? standards : standards.slice(0, 12);
  const nav = usePolicyNav();

  return (
    <div data-testid="academy-policies">
      {/* Hero */}
      <section className="academy-hero">
        <div className="mx-auto max-w-7xl px-4 pb-12 pt-8 sm:px-6 sm:pb-16 lg:px-8">
          <Breadcrumb />
          <div className="mt-10 grid gap-10 lg:grid-cols-[1.4fr_1fr] lg:items-end lg:gap-14">
            <div>
              <p className="academy-eyebrow">Governance &amp; quality</p>
              <h1 className="mt-4 text-balance font-display text-4xl font-semibold leading-[1.08] sm:text-5xl lg:text-[3.4rem]">Academy Policies</h1>
              <p className="academy-muted mt-5 max-w-2xl text-balance text-lg leading-relaxed">
                Ten policies that govern how the {ACADEMY.name} teaches, assesses, certifies and protects its learners, each benchmarked against international standards.
              </p>
            </div>
            <dl className="academy-glass grid grid-cols-2 gap-x-6 gap-y-4 rounded-2xl p-5 text-sm sm:p-6">
              <div><dt className="academy-muted text-xs">Version</dt><dd className="mt-0.5 font-semibold">{F.version}</dd></div>
              <div><dt className="academy-muted text-xs">Effective</dt><dd className="mt-0.5 font-semibold">{F.effective}</dd></div>
              <div><dt className="academy-muted text-xs">Standards referenced</dt><dd className="mt-0.5 font-semibold">{STANDARDS_INDEX.length}</dd></div>
              <div><dt className="academy-muted text-xs">Owner</dt><dd className="mt-0.5 font-semibold">{F.owner}</dd></div>
            </dl>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Principles */}
        <section className="py-14 sm:py-16" aria-labelledby="policy-principles">
          <p className="eyebrow" id="policy-principles">The principles behind every policy</p>
          <div className="academy-rule mt-4" aria-hidden />
          <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4" role="list">
            {F.principles.map((p) => (
              <li key={p.title} className="rounded-2xl border border-border bg-card p-6">
                <Check className="h-5 w-5 text-primary" aria-hidden />
                <h2 className="mt-4 font-display text-lg font-semibold">{p.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{p.text}</p>
              </li>
            ))}
          </ul>
        </section>

        {/* Policies */}
        <section className="scroll-mt-24 border-t border-border py-14 sm:py-16" id="policies" aria-labelledby="policies-title">
          <div className="max-w-3xl">
            <p className="eyebrow">The policy framework</p>
            <h2 id="policies-title" className="mt-2 font-display text-3xl font-semibold sm:text-4xl">Ten policies, one standard of trust</h2>
            <div className="academy-rule mt-4" aria-hidden />
          </div>

          <div className="mt-8 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div role="group" aria-label="Filter by who the policy applies to" className="flex flex-wrap gap-2">
              {[null, ...AUDIENCES].map((a) => (
                <button
                  key={a ?? "all"}
                  type="button"
                  aria-pressed={audience === a}
                  onClick={() => setAudience(a)}
                  className={cn(
                    "rounded-full border px-4 py-1.5 text-sm font-medium transition-colors",
                    audience === a ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground",
                  )}
                >
                  {a ? `For ${a.toLowerCase()}` : "All policies"}
                </button>
              ))}
            </div>
            <label className="relative block w-full lg:w-80">
              <span className="sr-only">Search the policies</span>
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search policies or standards"
                className="h-10 w-full rounded-full border border-border bg-card pl-10 pr-10 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary"
              />
              {query && (
                <button type="button" onClick={() => setQuery("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground" aria-label="Clear search">
                  <X className="h-4 w-4" aria-hidden />
                </button>
              )}
            </label>
          </div>
          <p className="mt-4 text-xs text-muted-foreground" aria-live="polite">
            {policies.length === ACADEMY_POLICIES.length ? `All ${policies.length} policies` : `${policies.length} of ${ACADEMY_POLICIES.length} policies`}
          </p>

          {policies.length ? (
            <ul className="mt-4 grid gap-5 md:grid-cols-2 xl:grid-cols-3" role="list">
              {policies.map((p) => <li key={p.slug}><PolicyCard policy={p} /></li>)}
            </ul>
          ) : (
            <div className="mt-4 rounded-2xl border border-dashed border-border p-10 text-center">
              <p className="font-medium">No policy matches “{query}”.</p>
              <button type="button" onClick={() => { setQuery(""); setAudience(null); }} className="mt-3 text-sm font-medium text-primary hover:underline">
                Show all policies
              </button>
            </div>
          )}
        </section>

        {/* Standards index */}
        <section className="border-t border-border py-14 sm:py-16" aria-labelledby="standards-title">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <p className="eyebrow">International benchmarks</p>
              <h2 id="standards-title" className="mt-2 font-display text-3xl font-semibold sm:text-4xl">Standards and frameworks</h2>
              <div className="academy-rule mt-4" aria-hidden />
              <p className="mt-4 text-base leading-relaxed text-muted-foreground">
                The {STANDARDS_INDEX.length} international standards, frameworks, laws and initiatives the policies are benchmarked against, and which policies draw on each.
              </p>
            </div>
            <label className="relative block w-full lg:w-80">
              <span className="sr-only">Search the standards</span>
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <input
                type="search"
                value={standardsQuery}
                onChange={(e) => setStandardsQuery(e.target.value)}
                placeholder="Search, e.g. UNESCO, ISO, WCAG"
                className="h-10 w-full rounded-full border border-border bg-card pl-10 pr-4 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary"
              />
            </label>
          </div>

          <div className="mt-8 overflow-x-auto rounded-2xl border border-border bg-card">
            <table className="w-full min-w-[40rem] text-left text-sm">
              <caption className="sr-only">Standards referenced by the Academy policies</caption>
              <thead className="border-b border-border bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th scope="col" className="px-5 py-3 font-semibold">Standard or framework</th>
                  <th scope="col" className="px-5 py-3 font-semibold">Used in</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {shownStandards.map((s) => (
                  <tr key={s.name} className="align-top">
                    <th scope="row" className="px-5 py-4 font-normal">
                      <span className="block font-medium text-foreground">{s.name}</span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">{s.source}</span>
                    </th>
                    <td className="px-5 py-4">
                      <ul className="flex flex-wrap gap-1.5" role="list">
                        {s.policies.map((p) => (
                          <li key={p.slug}>
                            <SpaLink
                              to={{ view: "academyPolicy", academyPolicySlug: p.slug }}
                              onNavigate={() => nav.toPolicy(p.slug)}
                              className="inline-block rounded-full border border-border px-2.5 py-0.5 text-xs text-muted-foreground transition-colors hover:border-primary/50 hover:text-primary"
                            >
                              {p.short}
                            </SpaLink>
                          </li>
                        ))}
                      </ul>
                    </td>
                  </tr>
                ))}
                {!shownStandards.length && (
                  <tr><td colSpan={2} className="px-5 py-8 text-center text-muted-foreground">No standard matches “{standardsQuery}”.</td></tr>
                )}
              </tbody>
            </table>
          </div>
          {!sq && standards.length > 12 && (
            <button
              type="button"
              onClick={() => setShowAllStandards((v) => !v)}
              aria-expanded={showAllStandards}
              className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
            >
              {showAllStandards ? "Show fewer" : `Show all ${standards.length} standards`}
              <ChevronDown className={cn("h-4 w-4 transition-transform", showAllStandards && "rotate-180")} aria-hidden />
            </button>
          )}
          <p className="mt-6 max-w-3xl text-xs leading-relaxed text-muted-foreground">{F.alignmentNote}</p>
        </section>

        {/* Governance */}
        <section className="border-t border-border py-14 sm:py-16" aria-labelledby="governance-title">
          <div className="grid gap-8 lg:grid-cols-[18rem_1fr] lg:gap-12">
            <div>
              <p className="eyebrow">How the policies are governed</p>
              <h2 id="governance-title" className="mt-2 font-display text-3xl font-semibold">Governance</h2>
              <div className="academy-rule mt-4" aria-hidden />
            </div>
            <dl className="grid gap-6 sm:grid-cols-2">
              {F.governance.map((g) => (
                <div key={g.title} className="rounded-2xl border border-border bg-card p-6">
                  <dt className="font-display text-lg font-semibold">{g.title}</dt>
                  <dd className="mt-2 text-sm leading-relaxed text-muted-foreground">{g.text}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      </div>

      {/* Contact */}
      <section className="academy-hero">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-14 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          <div className="max-w-2xl">
            <p className="academy-eyebrow">Questions about a policy</p>
            <h2 className="mt-3 text-balance font-display text-3xl font-semibold leading-tight sm:text-4xl">Raise a concern or ask a question</h2>
            <p className="academy-muted mt-3 text-base leading-relaxed">
              Each policy names the right contact route. For anything else, the Academy Academic Standards Office will direct your message.
            </p>
          </div>
          <button
            type="button"
            onClick={() => openContact("general", { subject: "Academy policies" })}
            className="inline-flex h-11 w-fit flex-shrink-0 items-center gap-2 rounded-full bg-[oklch(0.86_0.09_82)] px-6 text-sm font-semibold text-[oklch(0.22_0.09_292)] shadow-lg shadow-black/20 transition-transform hover:-translate-y-0.5"
          >
            Contact the Academy <ArrowRight className="h-4 w-4" aria-hidden />
          </button>
        </div>
      </section>
    </div>
  );
}

/* ───────────────────────────── /academy/policies/<slug> ───────────────────────────── */

const STANDARDS_ID = "standards";
const GOVERNANCE_ID = "governance";

function SectionBody({ section }: { section: PolicySection }) {
  return (
    <>
      {section.body?.map((p, i) => <p key={i} className="mt-4 leading-relaxed text-foreground/90">{p}</p>)}
      {section.terms && (
        <dl className="mt-5 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
          {section.terms.map((t) => (
            <div key={t.term} className="grid gap-1 px-5 py-4 sm:grid-cols-[13rem_1fr] sm:gap-6">
              <dt className="font-semibold text-foreground">{t.term}</dt>
              <dd className="text-sm leading-relaxed text-muted-foreground">{t.meaning}</dd>
            </div>
          ))}
        </dl>
      )}
      {section.points && (
        <ul className="mt-5 space-y-3" role="list">
          {section.points.map((p, i) => (
            <li key={i} className="flex gap-3 leading-relaxed text-foreground/90">
              <span className="mt-2.5 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-primary" aria-hidden />
              <span>{p}</span>
            </li>
          ))}
        </ul>
      )}
      {section.steps && (
        <ol className="mt-6 space-y-0" role="list">
          {section.steps.map((s, i) => (
            <li key={s.title} className="relative flex gap-4 pb-6 last:pb-0">
              {i < section.steps!.length - 1 && <span className="absolute left-[0.95rem] top-9 bottom-0 w-px bg-border" aria-hidden />}
              <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full border border-primary/30 bg-primary/10 text-xs font-semibold text-primary" aria-hidden>
                {i + 1}
              </span>
              <div className="pt-1">
                <p className="font-semibold text-foreground">{s.title}</p>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{s.text}</p>
              </div>
            </li>
          ))}
        </ol>
      )}
      {section.table && (
        <div className="mt-5 overflow-x-auto rounded-2xl border border-border bg-card">
          <table className="w-full min-w-[34rem] text-left text-sm">
            <caption className="sr-only">{section.table.caption}</caption>
            <thead className="border-b border-border bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
              <tr>{section.table.head.map((h) => <th key={h} scope="col" className="px-4 py-3 font-semibold">{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-border">
              {section.table.rows.map((row, i) => (
                <tr key={i} className="align-top">
                  {row.map((cell, j) =>
                    j === 0 ? (
                      <th key={j} scope="row" className="px-4 py-3.5 font-semibold text-foreground">{cell}</th>
                    ) : (
                      <td key={j} className="px-4 py-3.5 leading-relaxed text-muted-foreground">{cell}</td>
                    ),
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {section.after?.map((p, i) => <p key={i} className="mt-4 leading-relaxed text-foreground/90">{p}</p>)}
    </>
  );
}

/** Id of the section the reader is in (the last one whose heading has scrolled past the header), for the contents list. */
function useActiveSection(ids: string[]) {
  const [active, setActive] = useState(ids[0]);
  const key = ids.join("|");
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      let current = ids[0];
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= Math.max(200, window.innerHeight * 0.3)) current = id;
      }
      // At the bottom of the page the last sections can't reach the top; mark the last one.
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) {
        const lastVisible = [...ids].reverse().find((id) => (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) < window.innerHeight);
        if (lastVisible) current = lastVisible;
      }
      setActive(current);
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [key]);
  return active;
}

function PolicyPage({ policy }: { policy: AcademyPolicy }) {
  const nav = usePolicyNav();
  const PIcon = POLICY_ICONS[policy.icon];
  const contents = useMemo(
    () => [...policy.sections.map((s) => ({ id: s.id, title: s.title })), { id: STANDARDS_ID, title: "Standards and frameworks" }, { id: GOVERNANCE_ID, title: "Policy governance" }],
    [policy],
  );
  const active = useActiveSection(contents.map((c) => c.id));
  const [copied, setCopied] = useState(false);

  const index = ACADEMY_POLICIES.indexOf(policy);
  const prev = ACADEMY_POLICIES[index - 1];
  const next = ACADEMY_POLICIES[index + 1];
  const related = policy.related.map((s) => getAcademyPolicy(s)).filter((p): p is AcademyPolicy => !!p);

  const jump = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
    window.history.replaceState(null, "", `${window.location.pathname}#${id}`);
  };

  // A link to /academy/policies/<slug>#<section> opens at that section.
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (id && document.getElementById(id)) requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: "start" }));
  }, [policy.slug]);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href.split("#")[0]);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard unavailable */
    }
  };

  const contentsList = (

    <ol className="space-y-0.5 border-l border-border" role="list">
      {contents.map((c) => (
        <li key={c.id}>
          <a
            href={`#${c.id}`}
            onClick={(e) => { e.preventDefault(); jump(c.id); }}
            aria-current={active === c.id ? "location" : undefined}
            className={cn(
              "-ml-px block border-l-2 py-1.5 pl-3 text-sm transition-colors",
              active === c.id ? "border-primary font-semibold text-foreground" : "border-transparent text-muted-foreground hover:border-border hover:text-foreground",
            )}
          >
            {c.title}
          </a>
        </li>
      ))}
    </ol>
  );

  return (
    <div data-testid="academy-policy">
      {/* Hero */}
      <section className="academy-hero">
        <div className="mx-auto max-w-7xl px-4 pb-12 pt-8 sm:px-6 sm:pb-14 lg:px-8">
          <Breadcrumb policy={policy} />
          <div className="mt-10 grid gap-8 lg:grid-cols-[auto_1fr] lg:items-end lg:gap-12">
            <span className="academy-glass academy-gold flex h-20 w-20 items-center justify-center rounded-3xl print:hidden">
              <PIcon className="h-10 w-10" aria-hidden />
            </span>
            <div>
              <p className="academy-eyebrow">Academy policy</p>
              <h1 className="mt-3 text-balance font-display text-4xl font-semibold leading-[1.1] sm:text-5xl">{policy.title}</h1>
            </div>
          </div>
          <p className="academy-muted mt-6 max-w-3xl text-lg leading-relaxed">{policy.summary}</p>

          <dl className="mt-8 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-white/10 pt-6 text-sm sm:grid-cols-4">
            <div><dt className="academy-muted text-xs">Version</dt><dd className="mt-0.5 font-semibold">{F.version}</dd></div>
            <div><dt className="academy-muted text-xs">Effective</dt><dd className="mt-0.5 font-semibold">{F.effective}</dd></div>
            <div><dt className="academy-muted text-xs">Next review</dt><dd className="mt-0.5 font-semibold">{academyPolicyNextReview(policy)}</dd></div>
            <div><dt className="academy-muted text-xs">Owner</dt><dd className="mt-0.5 font-semibold">{F.owner}</dd></div>
          </dl>

          <div className="mt-6 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <ul className="flex flex-wrap gap-2" role="list" aria-label="Applies to">
              {policy.appliesTo.map((a) => (
                <li key={a} className="academy-glass inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium">
                  <Users className="academy-gold h-3 w-3" aria-hidden /> {a}
                </li>
              ))}
            </ul>
            <div className="flex flex-shrink-0 gap-2 print:hidden">
              <a
                href={academyPolicyPdfPath(policy.slug)}
                download
                className="academy-glass inline-flex h-9 items-center gap-2 rounded-full px-4 text-xs font-semibold transition-colors hover:bg-white/15"
                data-testid="policy-pdf"
              >
                <FileDown className="h-3.5 w-3.5" aria-hidden /> Download PDF
              </a>
              <button type="button" onClick={copyLink} className="academy-glass inline-flex h-9 items-center gap-2 rounded-full px-4 text-xs font-semibold transition-colors hover:bg-white/15">
                {copied ? <Check className="h-3.5 w-3.5" aria-hidden /> : <Link2 className="h-3.5 w-3.5" aria-hidden />}
                <span aria-live="polite">{copied ? "Link copied" : "Copy link"}</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-10 sm:px-6 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-14 lg:px-8 lg:py-14">
        {/* Contents */}
        <aside className="print:hidden lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:self-start lg:overflow-y-auto">
          <details className="rounded-2xl border border-border bg-card p-4 lg:hidden">
            <summary className="cursor-pointer text-sm font-semibold">On this page</summary>
            <div className="mt-3">{contentsList}</div>
          </details>
          <nav aria-label="On this page" className="hidden lg:block">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">On this page</p>
            <div className="mt-3">{contentsList}</div>
            <div className="mt-8 border-t border-border pt-6">
              <ContactButton policy={policy} className="h-auto w-full justify-center whitespace-normal py-2.5 text-center text-xs" />
            </div>
          </nav>
        </aside>

        {/* Text */}
        <article className="min-w-0 max-w-3xl" aria-label={policy.title}>
          {policy.sections.map((s, i) => (
            <section key={s.id} id={s.id} className={cn("scroll-mt-24", i > 0 && "mt-12 border-t border-border pt-12")} aria-labelledby={`${s.id}-h`}>
              <h2 id={`${s.id}-h`} className="font-display text-2xl font-semibold sm:text-[1.7rem]">{s.title}</h2>
              <SectionBody section={s} />
            </section>
          ))}

          {/* Standards */}
          <section id={STANDARDS_ID} className="mt-12 scroll-mt-24 border-t border-border pt-12" aria-labelledby="standards-h">
            <h2 id="standards-h" className="font-display text-2xl font-semibold sm:text-[1.7rem]">Standards and frameworks</h2>
            <p className="mt-4 leading-relaxed text-foreground/90">This policy is benchmarked against the following international standards, frameworks, laws and initiatives.</p>
            <ul className="mt-6 grid gap-4" role="list">
              {policy.standards.map((s) => (
                <li key={s.name} className="rounded-2xl border border-border bg-card p-5">
                  <div className="flex items-start gap-3">
                    <FileCheck className="mt-0.5 h-5 w-5 flex-shrink-0 text-primary" aria-hidden />
                    <div>
                      <p className="font-semibold leading-snug text-foreground">{s.name}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">{s.source}</p>
                      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.use}</p>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          {/* Governance */}
          <section id={GOVERNANCE_ID} className="mt-12 scroll-mt-24 border-t border-border pt-12" aria-labelledby="governance-h">
            <h2 id="governance-h" className="font-display text-2xl font-semibold sm:text-[1.7rem]">Policy governance</h2>
            <dl className="mt-6 grid gap-x-8 gap-y-4 rounded-2xl border border-border bg-muted/30 p-6 text-sm sm:grid-cols-2">
              <div><dt className="text-xs text-muted-foreground">Policy owner</dt><dd className="mt-0.5 font-medium">{F.owner}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Version and effective date</dt><dd className="mt-0.5 font-medium">{F.version}, {F.effective}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Review cycle</dt><dd className="mt-0.5 font-medium">{reviewLabel(policy.reviewMonths)}; next review {academyPolicyNextReview(policy)}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Applies to</dt><dd className="mt-0.5 font-medium">{policy.appliesTo.join(", ")}</dd></div>
            </dl>
            <p className="mt-5 text-sm leading-relaxed text-muted-foreground">{F.alignmentNote}</p>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              Precedence, changes, working days and language are set out in the{" "}
              <SpaLink to={{ view: "academyPolicy", academyPolicySlug: null }} onNavigate={() => nav.toPolicy(null)} className="font-medium text-primary hover:underline">
                Academy policy framework
              </SpaLink>
              .
            </p>
            <div className="mt-6 space-y-3 print:hidden">
              <ContactButton policy={policy} />
              <a href={academyPolicyPdfPath(policy.slug)} download className="flex items-center gap-2 text-sm font-semibold text-primary hover:underline">
                <FileDown className="h-4 w-4" aria-hidden /> Download the PDF edition
              </a>
            </div>
          </section>
        </article>
      </div>

      {/* Related */}
      {related.length > 0 && (
        <section className="border-t border-border bg-muted/20 print:hidden" aria-labelledby="related-h">
          <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
            <h2 id="related-h" className="font-display text-2xl font-semibold">Related policies</h2>
            <ul className="mt-6 grid gap-5 md:grid-cols-2 xl:grid-cols-4" role="list">
              {related.map((p) => <li key={p.slug}><PolicyCard policy={p} /></li>)}
            </ul>
          </div>
        </section>
      )}

      {/* Previous / next */}
      <nav className="mx-auto grid max-w-7xl gap-4 border-t border-border px-4 py-10 sm:grid-cols-2 sm:px-6 lg:px-8 print:hidden" aria-label="Previous and next policy">
        {prev ? (
          <SpaLink to={{ view: "academyPolicy", academyPolicySlug: prev.slug }} onNavigate={() => nav.toPolicy(prev.slug)} className="academy-card rounded-2xl border border-border bg-card p-5">
            <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"><ArrowLeft className="h-3.5 w-3.5" aria-hidden /> Previous policy</span>
            <span className="mt-1.5 block font-display text-lg font-semibold">{prev.title}</span>
          </SpaLink>
        ) : (
          <SpaLink to={{ view: "academyPolicy", academyPolicySlug: null }} onNavigate={() => nav.toPolicy(null)} className="academy-card rounded-2xl border border-border bg-card p-5">
            <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"><ArrowLeft className="h-3.5 w-3.5" aria-hidden /> Back to</span>
            <span className="mt-1.5 block font-display text-lg font-semibold">All Academy policies</span>
          </SpaLink>
        )}
        {next ? (
          <SpaLink to={{ view: "academyPolicy", academyPolicySlug: next.slug }} onNavigate={() => nav.toPolicy(next.slug)} className="academy-card rounded-2xl border border-border bg-card p-5 sm:text-right">
            <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground sm:justify-end">Next policy <ArrowRight className="h-3.5 w-3.5" aria-hidden /></span>
            <span className="mt-1.5 block font-display text-lg font-semibold">{next.title}</span>
          </SpaLink>
        ) : (
          <SpaLink to={{ view: "academyPolicy", academyPolicySlug: null }} onNavigate={() => nav.toPolicy(null)} className="academy-card rounded-2xl border border-border bg-card p-5 sm:text-right">
            <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground sm:justify-end">Back to <ArrowRight className="h-3.5 w-3.5" aria-hidden /></span>
            <span className="mt-1.5 block font-display text-lg font-semibold">All Academy policies</span>
          </SpaLink>
        )}
      </nav>
    </div>
  );
}

function PolicyNotFound() {
  const nav = usePolicyNav();
  return (
    <div className="mx-auto max-w-3xl px-4 py-24 text-center">
      <h1 className="font-display text-3xl font-semibold">Policy not found</h1>
      <SpaLink to={{ view: "academyPolicy", academyPolicySlug: null }} onNavigate={() => nav.toPolicy(null)} className="mt-6 inline-flex items-center gap-2 text-sm font-medium text-primary">
        <ArrowLeft className="h-4 w-4" aria-hidden /> All Academy policies
      </SpaLink>
    </div>
  );
}
