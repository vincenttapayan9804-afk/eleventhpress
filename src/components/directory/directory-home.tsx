"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight, BadgeCheck, Bookmark, Check, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, Code2, Compass, Filter, Globe2, Loader2, Plus, Rss, Search, ShieldCheck, SlidersHorizontal, MessageSquarePlus, X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  DIRECTORY_AREAS, FORMAT, FORMAT_LABEL, FUNDING, FUNDING_LABEL, LEVELS, LEVEL_LABEL, SELECTION, SELECTION_LABEL, SORTS, SORT_LABEL, areaByKey,
  directoryDisclaimer, directoryQueryString, type DirectoryQuery, type Verification,
} from "@/lib/knowledge-directory";
import type { PublicOpportunity } from "@/lib/knowledge-directory-server";
import { AREA_ICON, Countdown, SaveButton, StatusDot, isUndated, TrustBadge, verificationHelp, countryName, fmtDate, useSaved } from "./directory-ui";
import { SuggestDialog } from "./suggest-dialog";
import { AccountSyncNote, CompareToggle, CompareTray, MoveToList, SaveSearchButton, WorldMap, groupByList, useAccount } from "./phase1-ui";
import { SourceCarousel } from "./source-carousel";
import { areaCover } from "@/lib/knowledge-directory-covers";

export interface DirectoryStats {
  areaCounts: Record<string, number>;
  areaTotals?: Record<string, number>;
  open: number;
  verified: number;
  checked: number;
  closingSoon: number;
  countries: number;
  worldwide: boolean;
}

interface Props {
  items: PublicOpportunity[];
  total: number;
  page: number;
  pages: number;
  query: DirectoryQuery;
  stats: DirectoryStats;
  publisher: string;
  filterOptions: FilterOptions;
  /** Open listings naming each eligible country, for the map. */
  countryCounts?: Record<string, number>;
  openToAll?: number;
}

/** Option lists for the filter dropdowns, with display names worked out on the server so server and browser always agree. */
export interface FilterOptions {
  fields: string[];
  languages: [code: string, name: string][];
  countries: [code: string, name: string][];
}

const STATUS_TABS: { key: DirectoryQuery["status"]; label: string }[] = [
  { key: "open", label: "Open now" },
  { key: "upcoming", label: "Upcoming" },
  { key: "closed", label: "Closed" },
  { key: "all", label: "All" },
];

const QUICK: { label: string; patch: (q: DirectoryQuery) => Partial<DirectoryQuery>; on: (q: DirectoryQuery) => boolean }[] = [
  { label: "Fully funded", on: (q) => q.funding.includes("FULLY_FUNDED"), patch: (q) => ({ funding: toggle(q.funding, "FULLY_FUNDED") }) },
  { label: "Free to join", on: (q) => q.funding.includes("FREE_ACCESS"), patch: (q) => ({ funding: toggle(q.funding, "FREE_ACCESS") }) },
  { label: "Online", on: (q) => q.format.includes("VIRTUAL"), patch: (q) => ({ format: toggle(q.format, "VIRTUAL") }) },
  { label: "Open enrolment", on: (q) => q.selection.includes("OPEN_ENROLMENT"), patch: (q) => ({ selection: toggle(q.selection, "OPEN_ENROLMENT") }) },
];

function toggle<T extends string>(list: T[], v: T): T[] {
  return list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
}

const INITIATIVES: { name: string; text: string; status: "live" | "rolling" | "planned"; note: string }[] = [
  { name: "Global Opportunities Hub", text: "This directory of scholarships, grants, events, internships, fellowships and competitions.", status: "live", note: "Live: this directory" },
  { name: "Global Scholarship Watch", text: "Scholarship deadlines, eligibility, coverage and how to apply, with live countdowns.", status: "live", note: "Live: Scholarships area" },
  { name: "Open Knowledge Library", text: "Free educational materials, research and toolkits, each shared under its own licence.", status: "live", note: "Live: Open Resources shelf" },
  { name: "Global Events Calendar", text: "International conferences, seminars and webinars you can add to your own calendar.", status: "rolling", note: "Rolling out: calendar files per event" },
  { name: "Research Access Initiative", text: "Open research, collaboration and support for emerging researchers.", status: "planned", note: "Planned" },
  { name: "Global Mentorship Network", text: "Connecting learners and professionals with vetted mentors.", status: "planned", note: "Planned: safeguarding rules first" },
  { name: "Global Impact Fund", text: "Future support for educational access and community projects.", status: "planned", note: "Planned: not accepting money" },
  { name: "Global Recognition Program", text: "Awards for research, education and community impact, with published criteria.", status: "planned", note: "Planned" },
];

const GOVERNANCE_FIELDS = [
  "Official source and application link", "Organiser", "Who can apply, by country", "Opening and closing dates", "Funding amount or coverage",
  "Eligibility requirements", "How to apply", "Any participation fee", "Date last checked", "Status: open, upcoming, closed or suspended",
];

function OpportunityCard({ o }: { o: PublicOpportunity }) {
  const area = areaByKey(o.area);
  const Icon = AREA_ICON[o.area] ?? Compass;
  const facets = [
    o.funding !== "NOT_STATED" ? FUNDING_LABEL[o.funding as keyof typeof FUNDING_LABEL] : null,
    // Funding calls read from an open service have no attendance format.
    o.importedFrom ? null : FORMAT_LABEL[o.format as keyof typeof FORMAT_LABEL],
    SELECTION_LABEL[o.selection as keyof typeof SELECTION_LABEL],
  ].filter(Boolean) as string[];
  const where = o.eligibleCountries.length === 0 ? null : o.eligibleCountries.includes("WORLDWIDE") ? "Worldwide" : o.eligibleCountries.length > 2 ? `${o.eligibleCountries.length} countries` : o.eligibleCountries.map(countryName).join(", ");
  return (
    <article className="group relative flex h-full flex-col rounded-2xl border border-border/70 bg-card p-5 shadow-[0_1px_0_oklch(1_0_0/0.6)_inset,0_10px_30px_-18px_oklch(0.38_0.18_295/0.35)] transition duration-300 hover:-translate-y-0.5 hover:border-[var(--royal-300)]/60 hover:shadow-[0_18px_40px_-20px_oklch(0.38_0.18_295/0.45)] motion-reduce:transition-none motion-reduce:hover:translate-y-0">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2 text-xs font-medium text-[var(--royal-600)]">
          <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[var(--royal-100)] to-[var(--royal-50)] text-[var(--royal-600)] ring-1 ring-[var(--royal-200)]/60">
            <Icon className="size-3.5" aria-hidden />
          </span>
          <span className="truncate">{o.subtype || area?.label}</span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <CompareToggle kind="OPP" item={{ ref: o.slug, title: o.title }} />
          <SaveButton item={{ slug: o.slug, title: o.title, organiserName: o.organiserName, closesAt: o.closesAt, rolling: o.rolling, timezone: o.timezone }} />
        </div>
      </div>
      <h3 className="mt-3 font-display text-lg leading-snug text-foreground">
        <Link href={`/directory/${o.slug}`} className="after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none group-hover:text-primary">
          {o.title}
        </Link>
      </h3>
      <p className="mt-0.5 text-sm text-muted-foreground">{o.organiserName}</p>
      <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-foreground/80">{o.summary}</p>
      <div className="mb-4 mt-3 flex flex-wrap gap-1.5">
        {facets.map((f) => (
          <span key={f} className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-foreground/75">{f}</span>
        ))}
        {where && <span className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-foreground/75">{where}</span>}
      </div>
      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3">
        <div className="flex items-center gap-2">
          <StatusDot status={o.status === "OPEN" && isUndated(o) ? "TBC" : o.status} />
          <Countdown closesAt={o.closesAt} rolling={o.rolling} status={o.status} tz={o.timezone} startsAt={o.startsAt} />
          {o.closesAt && !o.rolling && <span className="text-xs text-muted-foreground">{fmtDate(o.closesAt, o.timezone)}</span>}
        </div>
        <TrustBadge v={o.verification} />
      </div>
    </article>
  );
}

function MultiSelect<T extends string>({ id, title, options, labels, value, onChange }: {
  id: string; title: string; options: readonly T[]; labels: Record<T, string>; value: T[]; onChange: (v: T[]) => void;
}) {
  const summary = value.length === 0 ? `Any ${title.toLowerCase()}` : value.length === 1 ? labels[value[0]] : `${value.length} selected`;
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{title}</label>
      <Popover>
        <PopoverTrigger asChild>
          <button id={id} type="button" className={`${SELECT_CLS} flex items-center justify-between gap-2 text-left`} aria-haspopup="listbox">
            <span className={`truncate ${value.length ? "text-foreground" : "text-muted-foreground"}`}>{summary}</span>
            <ChevronDown className="size-4 shrink-0 opacity-60" aria-hidden />
          </button>
        </PopoverTrigger>
        <PopoverContent side="bottom" align="start" avoidCollisions={false} className="w-[--radix-popover-trigger-width] min-w-56 p-1.5">
          <div role="listbox" aria-multiselectable="true" aria-label={title}>
            {options.map((o) => {
              const on = value.includes(o);
              return (
                <label key={o} className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-sm hover:bg-muted">
                  <input type="checkbox" checked={on} onChange={() => onChange(toggle(value, o))} className="size-4 rounded border-border accent-[var(--royal-600)]" />
                  {labels[o]}
                </label>
              );
            })}
          </div>
          {value.length > 0 && (
            <button type="button" onClick={() => onChange([])} className="mt-1 w-full rounded-md px-2 py-1.5 text-left text-xs text-muted-foreground hover:bg-muted hover:text-foreground">Clear {title.toLowerCase()}</button>
          )}
        </PopoverContent>
      </Popover>
    </div>
  );
}

const SELECT_CLS = "h-9 w-full rounded-lg border border-border bg-background px-2.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50";

type Opt = { value: string; label: string };

/**
 * Single-choice dropdown that always opens downward (native selects let the
 * browser flip the list upward near the bottom of the screen). Long lists get
 * a search box; the trigger scrolls into view first so the list has room.
 */
export function SingleSelect({ id, value, onChange, options, placeholder, className = "", searchable, ariaLabel, triggerClassName }: {
  id?: string; value: string; onChange: (v: string) => void; options: Opt[]; placeholder?: string; className?: string;
  searchable?: boolean; ariaLabel?: string; triggerClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const [find, setFind] = useState("");
  const trigger = useRef<HTMLButtonElement>(null);
  const all = placeholder !== undefined ? [{ value: "", label: placeholder }, ...options] : options;
  const shown = find ? all.filter((o) => o.value && o.label.toLowerCase().includes(find.toLowerCase())) : all;
  const current = all.find((o) => o.value === value);
  const onOpen = (o: boolean) => {
    if (o && trigger.current) {
      const below = window.innerHeight - trigger.current.getBoundingClientRect().bottom;
      if (below < 320) trigger.current.scrollIntoView({ block: "center" });
    }
    if (!o) setFind("");
    setOpen(o);
  };
  const pick = (v: string) => { onChange(v); onOpen(false); };
  return (
    <Popover open={open} onOpenChange={onOpen}>
      <PopoverTrigger asChild>
        <button
          ref={trigger}
          id={id}
          type="button"
          aria-label={ariaLabel}
          aria-haspopup="listbox"
          aria-expanded={open}
          className={triggerClassName ?? `${SELECT_CLS} flex items-center justify-between gap-2 text-left ${className}`}
        >
          <span className={`truncate ${value ? "text-foreground" : "text-muted-foreground"}`}>{current?.label ?? placeholder}</span>
          <ChevronDown className={`size-4 shrink-0 opacity-60 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent
        side="bottom"
        align="start"
        avoidCollisions={false}
        className="flex w-[--radix-popover-trigger-width] min-w-56 flex-col p-1.5"
        style={{ maxHeight: "max(12rem, min(20rem, calc(var(--radix-popover-content-available-height) - 12px)))" }}
      >
        {searchable && (
          <input
            autoFocus
            value={find}
            onChange={(e) => setFind(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && shown[0]) { e.preventDefault(); pick(shown[0].value); } }}
            placeholder="Type to search…"
            aria-label="Search options"
            className="mb-1.5 h-8 w-full shrink-0 rounded-md border border-border bg-background px-2.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
          />
        )}
        <div role="listbox" aria-label={ariaLabel ?? placeholder} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {shown.length === 0 && <p className="px-2 py-1.5 text-sm text-muted-foreground">No matches</p>}
          {shown.map((o) => {
            const on = o.value === value;
            return (
              <button
                key={o.value || "_any"}
                type="button"
                role="option"
                aria-selected={on}
                onClick={() => pick(o.value)}
                className={`flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted focus-visible:bg-muted focus-visible:outline-none ${on ? "font-medium text-foreground" : o.value ? "" : "text-muted-foreground"}`}
              >
                <span className="truncate">{o.label}</span>
                {on && <Check className="size-4 shrink-0 text-[var(--royal-600)] dark:text-[var(--royal-300)]" aria-hidden />}
              </button>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function FilterPanel({ query, go, options }: { query: DirectoryQuery; go: (p: Partial<DirectoryQuery>) => void; options: FilterOptions }) {
  const fields = query.field && !options.fields.includes(query.field) ? [...options.fields, query.field] : options.fields;
  const languages = query.language && !options.languages.some(([c]) => c === query.language) ? [...options.languages, [query.language, query.language] as [string, string]] : options.languages;
  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <label htmlFor="kd-area" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Area</label>
        <SingleSelect id="kd-area" value={query.area ?? ""} onChange={(v) => go({ area: v || null })} placeholder="All areas" options={DIRECTORY_AREAS.map((a) => ({ value: a.key, label: a.label }))} />
      </div>
      <MultiSelect id="kd-funding" title="Funding" options={FUNDING.filter((f) => f !== "NOT_STATED")} labels={FUNDING_LABEL} value={query.funding} onChange={(v) => go({ funding: v })} />
      <label className="flex cursor-pointer items-center gap-2.5 text-sm">
        <input type="checkbox" checked={query.fee === "none"} onChange={() => go({ fee: query.fee === "none" ? null : "none" })} className="size-4 rounded border-border accent-[var(--royal-600)]" />
        No fee to apply
      </label>
      <MultiSelect id="kd-format" title="Format" options={FORMAT} labels={FORMAT_LABEL} value={query.format} onChange={(v) => go({ format: v })} />
      <MultiSelect id="kd-selection" title="Selection" options={SELECTION} labels={SELECTION_LABEL} value={query.selection} onChange={(v) => go({ selection: v })} />
      <div className="space-y-2">
        <label htmlFor="kd-level" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Level</label>
        <SingleSelect id="kd-level" value={query.level ?? ""} onChange={(v) => go({ level: (v || null) as DirectoryQuery["level"] })} placeholder="Any level" options={LEVELS.filter((l) => l !== "ANY").map((l) => ({ value: l, label: LEVEL_LABEL[l] }))} />
      </div>
      <div className="space-y-2">
        <label htmlFor="kd-field" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Subject</label>
        <SingleSelect id="kd-field" value={query.field ?? ""} onChange={(v) => go({ field: v || null })} placeholder="Any subject" options={fields.map((f) => ({ value: f, label: cap(f) }))} />
      </div>
      <div className="space-y-2">
        <label htmlFor="kd-language" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Language</label>
        <SingleSelect id="kd-language" value={query.language ?? ""} onChange={(v) => go({ language: v || null })} placeholder="Any language" options={languages.map(([l, n]) => ({ value: l, label: n }))} />
      </div>
      <div className="space-y-2">
        <label htmlFor="kd-country" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">I live in</label>
        <SingleSelect id="kd-country" value={query.country ?? ""} onChange={(v) => go({ country: v || null })} placeholder="Any country" searchable options={options.countries.map(([c, n]) => ({ value: c, label: n }))} />
        <p className="text-[11px] leading-snug text-muted-foreground">Shows listings open to your country, plus worldwide ones.</p>
      </div>
    </div>
  );
}

function SavedSheet() {
  const saved = useSaved();
  const acct = useAccount();
  const count = saved.items.length;
  const groups = groupByList(saved.items);
  const lists = groups.map(([l]) => l);
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline" className="gap-2" data-testid="kd-saved-button">
          <Bookmark className="size-4" /> Saved
          <span className="rounded-full bg-[var(--gold-400)]/20 px-1.5 text-xs tabular-nums text-[var(--gold-600)] dark:text-[var(--gold-300)]">{count}</span>
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle className="font-display text-xl">Saved opportunities</SheetTitle>
          <SheetDescription>{acct.status === "signed-in" ? "Synced to your account, on every device you sign in on." : "Kept on this device. No account needed."}</SheetDescription>
        </SheetHeader>
        <div className="space-y-2 px-4 pb-6">
          <AccountSyncNote kind="OPP" />
          {saved.items.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
              <Bookmark className="mx-auto mb-2 size-6" aria-hidden /> Tap the bookmark on any listing to keep it here.
            </div>
          ) : (
            <>
              {groups.map(([list, rows]) => (
                <div key={list} className="space-y-2 pt-2">
                  {(groups.length > 1 || acct.status === "signed-in") && <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{list} <span className="tabular-nums">({rows.length})</span></h3>}
              {rows.map((i) => (
                <div key={i.slug} className="flex items-start gap-3 rounded-xl border border-border/70 p-3">
                  <div className="min-w-0 flex-1">
                    <Link href={`/directory/${i.slug}`} className="font-medium hover:text-primary">{i.title}</Link>
                    <p className="text-xs text-muted-foreground">{i.organiserName}</p>
                    <div className="mt-1"><Countdown closesAt={i.closesAt} rolling={i.rolling} status="OPEN" compact tz={i.timezone ?? null} /></div>
                    {acct.status === "signed-in" && <MoveToList current={i.list || "Saved"} lists={lists} label={i.title} onMove={(l) => saved.move(i.slug, l)} />}
                  </div>
                  <button type="button" onClick={() => saved.remove(i.slug)} aria-label={`Remove ${i.title}`} className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground">
                    <X className="size-4" />
                  </button>
                </div>
              ))}
                </div>
              ))}
              <button type="button" onClick={saved.clear} className="pt-2 text-xs text-muted-foreground underline-offset-2 hover:underline">Clear all</button>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

export function DirectoryHome({ items, total, page, pages, query, stats, publisher, filterOptions, countryCounts = {}, openToAll = 0 }: Props) {
  const [showMap, setShowMap] = useState(false);
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [text, setText] = useState(query.q);
  const [shownQ, setShownQ] = useState(query.q);
  if (shownQ !== query.q) {
    // The URL's search changed (back button, cleared filter): show it in the box.
    setShownQ(query.q);
    setText(query.q);
  }
  const resultsRef = useRef<HTMLDivElement>(null);

  const go = (patch: Partial<DirectoryQuery>, scroll = false) => {
    const next = { ...query, ...patch, page: patch.page ?? 1 };
    startTransition(() => {
      router.push(`/directory${directoryQueryString(next)}`, { scroll: false });
    });
    if (scroll) resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const active: { label: string; clear: Partial<DirectoryQuery> }[] = [
    ...(query.q ? [{ label: `“${query.q}”`, clear: { q: "" } }] : []),
    ...(query.area ? [{ label: areaByKey(query.area)?.label ?? query.area, clear: { area: null } }] : []),
    ...query.funding.map((f) => ({ label: FUNDING_LABEL[f], clear: { funding: query.funding.filter((x) => x !== f) } })),
    ...query.format.map((f) => ({ label: FORMAT_LABEL[f], clear: { format: query.format.filter((x) => x !== f) } })),
    ...query.selection.map((f) => ({ label: SELECTION_LABEL[f], clear: { selection: query.selection.filter((x) => x !== f) } })),
    ...(query.level ? [{ label: LEVEL_LABEL[query.level as keyof typeof LEVEL_LABEL], clear: { level: null } }] : []),
    ...(query.country ? [{ label: filterOptions.countries.find(([c]) => c === query.country)?.[1] ?? query.country, clear: { country: null } }] : []),
    ...(query.field ? [{ label: cap(query.field), clear: { field: null } }] : []),
    ...(query.language ? [{ label: filterOptions.languages.find(([c]) => c === query.language)?.[1] ?? query.language, clear: { language: null } }] : []),
    ...(query.fee ? [{ label: "No fee to apply", clear: { fee: null } }] : []),
  ];
  const filtered = active.length > 0 || query.status !== "open";
  const selectedArea = query.area ? areaByKey(query.area) : undefined;
  const clearAll = () => go({ q: "", area: null, funding: [], format: [], selection: [], level: null, country: null, field: null, language: null, fee: null, status: "open" });
  const filterCount = query.funding.length + query.format.length + query.selection.length + (query.level ? 1 : 0) + (query.country ? 1 : 0) + (query.field ? 1 : 0) + (query.language ? 1 : 0) + (query.fee ? 1 : 0) + (query.area ? 1 : 0);

  return (
    <div className="pb-20">
      {/* ── Hero ─────────────────────────────────────────────────────────── */}
      <section className="relative isolate overflow-hidden bg-[oklch(0.24_0.10_292)] text-white">
        <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(60%_80%_at_15%_0%,oklch(0.50_0.18_296/0.55),transparent_60%),radial-gradient(45%_60%_at_95%_20%,oklch(0.78_0.12_80/0.28),transparent_60%),linear-gradient(180deg,oklch(0.24_0.10_292),oklch(0.18_0.07_290))]" />
        <div aria-hidden className="absolute inset-0 -z-10 opacity-[0.07] [background-image:linear-gradient(white_1px,transparent_1px),linear-gradient(90deg,white_1px,transparent_1px)] [background-size:44px_44px] [mask-image:radial-gradient(70%_70%_at_50%_30%,black,transparent)]" />
        <div className="mx-auto max-w-6xl px-4 pb-14 pt-14 sm:px-6 sm:pb-16 sm:pt-20">
          <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--gold-300)] backdrop-blur">
            <Compass className="size-3.5" aria-hidden /> Open International Knowledge Directory
          </p>
          <h1 className="mt-5 max-w-3xl font-display text-4xl leading-[1.08] tracking-tight sm:text-6xl">
            Find opportunities to{" "}
            <span className="bg-gradient-to-r from-[var(--gold-200)] via-[var(--gold-300)] to-[var(--gold-400)] bg-clip-text text-transparent">learn, research and grow</span>.
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-white/75 sm:text-lg">
            Scholarships, free learning, research funding and events from organisers around the world. Free to search, checked against official sources, and never paid placement.
          </p>

          <form
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              go({ q: text.trim() }, true);
            }}
            className="mt-8 flex max-w-3xl flex-col gap-2 rounded-2xl border border-white/15 bg-white/10 p-2 shadow-2xl shadow-black/20 backdrop-blur-xl sm:flex-row sm:items-center"
          >
            <label className="flex min-w-0 flex-1 items-center gap-2 rounded-xl bg-white px-3 text-foreground ring-[var(--gold-300)] focus-within:ring-2 dark:bg-[var(--royal-50)]">
              <Search className="size-5 shrink-0 text-muted-foreground" aria-hidden />
              <span className="sr-only">Search the directory</span>
              <input
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Search scholarships, courses, grants…"
                className="h-12 w-full min-w-0 truncate bg-transparent text-base outline-none placeholder:text-muted-foreground/80 focus:outline-none focus-visible:outline-none! focus-visible:ring-0"
                data-testid="kd-search"
              />
            </label>
            <SingleSelect
              ariaLabel="Area"
              value={query.area ?? ""}
              onChange={(v) => go({ area: v || null }, true)}
              placeholder="All areas"
              options={DIRECTORY_AREAS.map((a) => ({ value: a.key, label: a.label }))}
              triggerClassName="flex h-12 items-center justify-between gap-2 rounded-xl border-0 bg-white/90 px-3 text-left text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-[var(--gold-300)] sm:w-48 sm:shrink-0 dark:bg-[var(--royal-50)]"
            />
            <Button type="submit" size="lg" className="h-12 rounded-xl bg-[var(--gold-400)] px-6 text-base font-semibold text-[oklch(0.24_0.10_292)] hover:bg-[var(--gold-300)]">
              {pending ? <Loader2 className="size-4 animate-spin" /> : "Search"}
            </Button>
          </form>

          <div className="mt-4 flex flex-wrap gap-2">
            {QUICK.map((c) => {
              const on = c.on(query);
              return (
                <button
                  key={c.label}
                  type="button"
                  aria-pressed={on}
                  onClick={() => go(c.patch(query), true)}
                  className={`rounded-full border px-3.5 py-1.5 text-sm transition ${on ? "border-[var(--gold-300)] bg-[var(--gold-300)] font-medium text-[oklch(0.24_0.10_292)]" : "border-white/20 bg-white/5 text-white/85 hover:border-white/40 hover:bg-white/10"}`}
                >
                  {on && <CheckCircle2 className="-ml-0.5 mr-1 inline size-3.5" aria-hidden />}
                  {c.label}
                </button>
              );
            })}
          </div>

          <dl className="mt-10 grid max-w-3xl grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              ["Open now or any time", stats.open],
              stats.verified > 0 ? ["Officially verified", stats.verified] : ["Read from official sources this month", stats.checked],
              ["Closing in 14 days", stats.closingSoon],
              [stats.worldwide ? "Countries + worldwide" : "Countries", stats.countries],
            ].map(([k, v]) => (
              <div key={k as string} className="rounded-2xl border border-white/10 bg-white/[0.06] px-4 py-3 backdrop-blur">
                <dd className="font-display text-3xl tabular-nums">{v}</dd>
                <dt className="mt-0.5 text-xs text-white/60">{k}</dt>
              </div>
            ))}
          </dl>

          <SourceCarousel />
        </div>
      </section>

      {/* ── Areas ────────────────────────────────────────────────────────── */}
      <section className="mx-auto max-w-6xl px-4 pt-14 sm:px-6" aria-labelledby="kd-areas">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--gold-600)] dark:text-[var(--gold-300)]">Explore</p>
            <h2 id="kd-areas" className="mt-1 font-display text-3xl tracking-tight">Fifteen areas, one place</h2>
          </div>
          <p className="max-w-md text-sm text-muted-foreground">Every area has listings from reputable organisers, and more are added as each one is checked.</p>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {DIRECTORY_AREAS.map((a) => {
            const Icon = AREA_ICON[a.key] ?? Compass;
            const n = stats.areaCounts[a.key] ?? 0;
            const all = stats.areaTotals?.[a.key] ?? n;
            const on = query.area === a.key;
            return (
              <button
                key={a.key}
                type="button"
                onClick={() => go({ area: on ? null : a.key, status: on ? query.status : "all" }, true)}
                aria-pressed={on}
                className={`group relative isolate flex aspect-[4/5] flex-col justify-end overflow-hidden rounded-2xl text-left text-white shadow-[0_14px_34px_-20px_oklch(0.25_0.1_293/0.7)] ring-1 transition duration-300 motion-reduce:transition-none sm:aspect-[4/4.6] ${
                  on ? "ring-2 ring-[var(--gold-400)] ring-offset-2 ring-offset-background" : "ring-black/5 hover:-translate-y-1 hover:shadow-[0_22px_44px_-22px_oklch(0.25_0.1_293/0.8)] motion-reduce:hover:translate-y-0"
                }`}
              >
                <img src={areaCover(a.key, true)} alt="" width={640} height={360} loading="lazy" decoding="async" className="absolute inset-0 -z-10 size-full object-cover transition duration-700 group-hover:scale-105 motion-reduce:transition-none" />
                <span aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-[oklch(0.16_0.06_293/0.96)] via-[oklch(0.2_0.08_293/0.55)] to-[oklch(0.2_0.08_293/0.05)]" />
                <span className="absolute left-3 top-3 inline-flex size-9 items-center justify-center rounded-xl bg-white/15 text-[oklch(0.86_0.11_85)] ring-1 ring-white/25 backdrop-blur-md">
                  <Icon className="size-[18px]" aria-hidden />
                </span>
                <span className="p-3.5">
                  <span className="block font-display text-[15px] font-semibold leading-snug [text-wrap:balance] sm:text-base">{a.label}</span>
                  <span className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] font-medium">
                    <span className="rounded-full bg-white/15 px-2 py-0.5 ring-1 ring-white/20 backdrop-blur-sm">{all} {all === 1 ? "listing" : "listings"}</span>
                    {n > 0 && <span className="rounded-full bg-emerald-400/20 px-2 py-0.5 text-emerald-100 ring-1 ring-emerald-300/30">{n} open</span>}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
        <p className="mt-3 text-[11px] text-muted-foreground">Cover photos from <a href="https://unsplash.com/?utm_source=knowledge_directory&utm_medium=referral" target="_blank" rel="noopener noreferrer" className="underline-offset-2 hover:underline">Unsplash</a>.</p>
      </section>

      {/* ── Global Directories ───────────────────────────────────────────── */}
      <section className="mx-auto max-w-6xl px-4 pt-10 sm:px-6">
        <a href="/directories" data-testid="kd-global-directories" className="group flex flex-col gap-3 rounded-2xl border border-border/70 bg-gradient-to-r from-[var(--royal-50)] to-transparent p-5 transition hover:border-[var(--royal-300)]/70 sm:flex-row sm:items-center sm:justify-between">
          <span>
            <span className="block text-xs font-semibold uppercase tracking-[0.18em] text-[var(--gold-600)] dark:text-[var(--gold-300)]">New</span>
            <span className="mt-1 block font-display text-xl font-semibold">Global Directories: organisations, research resources and business partners</span>
            <span className="mt-1 block text-sm text-muted-foreground">Sixteen directories, from think tanks and labs to repositories, datasets, accelerators and AI tools.</span>
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-primary">Explore <ArrowRight className="size-4 transition group-hover:translate-x-0.5" aria-hidden /></span>
        </a>
      </section>

      {/* ── Results ──────────────────────────────────────────────────────── */}
      <section ref={resultsRef} id="results" className="mx-auto max-w-6xl scroll-mt-24 px-4 pt-14 sm:px-6" aria-labelledby="kd-results">
        <div className="lg:grid lg:grid-cols-[230px_1fr] lg:gap-8">
          <aside className="hidden lg:block">
            <div className="sticky top-24 rounded-2xl border border-border/70 bg-card p-5">
              <p className="mb-4 flex items-center gap-2 text-sm font-semibold"><SlidersHorizontal className="size-4" /> Filters</p>
              <FilterPanel query={query} go={go} options={filterOptions} />
            </div>
          </aside>

          <div>
            {selectedArea && (
              <div className="relative isolate mb-6 overflow-hidden rounded-3xl text-white shadow-[0_24px_60px_-30px_oklch(0.25_0.1_293/0.8)]">
                <img src={areaCover(selectedArea.key)} alt="" width={1600} height={900} decoding="async" className="absolute inset-0 -z-10 size-full object-cover" />
                <span aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-r from-[oklch(0.17_0.07_293/0.95)] via-[oklch(0.2_0.08_293/0.78)] to-[oklch(0.22_0.08_293/0.25)]" />
                <div className="flex min-h-48 flex-col justify-end gap-3 p-6 sm:min-h-56 sm:p-8">
                  <span className="inline-flex w-fit items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-[oklch(0.86_0.11_85)] ring-1 ring-white/20 backdrop-blur-md">
                    {(() => { const I = AREA_ICON[selectedArea.key] ?? Compass; return <I className="size-3.5" aria-hidden />; })()} Area
                  </span>
                  <p className="max-w-2xl font-display text-2xl leading-tight tracking-tight [text-wrap:balance] sm:text-3xl">{selectedArea.label}</p>
                  <p className="max-w-2xl text-sm leading-relaxed text-white/80">{selectedArea.subtypes.slice(0, 5).join(" · ")}</p>
                  <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
                    <span className="rounded-full bg-white/15 px-2.5 py-1 ring-1 ring-white/20">{stats.areaTotals?.[selectedArea.key] ?? 0} listings</span>
                    <span className="rounded-full bg-emerald-400/20 px-2.5 py-1 text-emerald-100 ring-1 ring-emerald-300/30">{stats.areaCounts[selectedArea.key] ?? 0} open or opening soon</span>
                    <button type="button" onClick={() => go({ area: null })} className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-white/80 ring-1 ring-white/25 hover:bg-white/10 hover:text-white">
                      <X className="size-3" aria-hidden /> All areas
                    </button>
                  </div>
                </div>
              </div>
            )}
            <div className="flex flex-wrap items-center gap-3">
              <h2 id="kd-results" className="font-display text-2xl tracking-tight">
                {total} {total === 1 ? "opportunity" : "opportunities"}
              </h2>
              {pending && <Loader2 className="size-4 animate-spin text-muted-foreground" aria-label="Updating" />}
              <div className="ml-auto flex flex-wrap items-center gap-2">
                <Sheet>
                  <SheetTrigger asChild>
                    <Button variant="outline" className="gap-2 lg:hidden"><Filter className="size-4" /> Filters{filterCount > 0 && <span className="rounded-full bg-primary px-1.5 text-xs text-primary-foreground">{filterCount}</span>}</Button>
                  </SheetTrigger>
                  <SheetContent side="left" className="w-full overflow-y-auto sm:max-w-sm">
                    <SheetHeader><SheetTitle>Filters</SheetTitle><SheetDescription>Results update as you choose.</SheetDescription></SheetHeader>
                    <div className="px-4 pb-8"><FilterPanel query={query} go={go} options={filterOptions} /></div>
                  </SheetContent>
                </Sheet>
                <SingleSelect ariaLabel="Sort" value={query.sort} onChange={(v) => go({ sort: v as DirectoryQuery["sort"] })} className="w-48" options={SORTS.map((k) => ({ value: k, label: SORT_LABEL[k] }))} />
                <Button variant="outline" className="gap-2" aria-pressed={showMap} onClick={() => setShowMap((v) => !v)} data-testid="kd-map-toggle">
                  <Globe2 className="size-4" /> {showMap ? "Hide map" : "Map"}
                </Button>
                <SavedSheet />
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <SaveSearchButton kind="KD_SEARCH" query={directoryQueryString({ ...query, page: 1, sort: "deadline", status: "open" }).replace(/^\?/, "")} className="h-9" />
              <span className="text-xs text-muted-foreground">Get an email when new listings match this search.</span>
            </div>
            {showMap && (
              <div className="mt-4">
                <WorldMap
                  counts={countryCounts}
                  selected={query.country}
                  onPick={(c) => go({ country: c }, true)}
                  noun={["listing", "listings"]}
                  note={`Open listings limited to named countries. ${openToAll} more are open to people from anywhere. Click a country to see what is open to people living there.`}
                />
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-1.5 rounded-full border border-border/70 bg-muted/40 p-1" role="tablist" aria-label="Status">
              {STATUS_TABS.map((s) => (
                <button
                  key={s.key}
                  role="tab"
                  aria-selected={query.status === s.key}
                  onClick={() => go({ status: s.key })}
                  className={`flex-1 rounded-full px-3 py-1.5 text-sm font-medium transition sm:flex-none ${query.status === s.key ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
                >
                  {s.label}
                </button>
              ))}
            </div>

            {active.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                {active.map((a) => (
                  <button key={a.label} type="button" onClick={() => go(a.clear)} className="inline-flex items-center gap-1 rounded-full bg-[var(--royal-100)] px-2.5 py-1 text-xs font-medium text-[var(--royal-700)] hover:bg-[var(--royal-200)]">
                    {a.label} <X className="size-3" aria-hidden /><span className="sr-only">Remove filter</span>
                  </button>
                ))}
                <button type="button" onClick={clearAll} className="px-1 text-xs text-muted-foreground underline-offset-2 hover:underline">Clear all</button>
              </div>
            )}

            <div className={`mt-5 transition-opacity ${pending ? "opacity-60" : ""}`}>
              {items.length === 0 ? (
                <div className="relative overflow-hidden rounded-2xl border border-dashed border-[var(--royal-300)]/60 bg-gradient-to-br from-[var(--royal-50)] to-transparent p-10 text-center">
                  <Compass className="mx-auto size-10 text-[var(--royal-400)]" aria-hidden />
                  {filtered ? (
                    <>
                      <p className="mt-3 font-display text-xl">Nothing {query.status === "all" ? "matches" : `${query.status} matches`} these filters</p>
                      <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">Try fewer filters{query.status !== "all" ? ", or include every status" : ""}. New listings are added as each one is checked.</p>
                      <div className="mt-5 flex flex-wrap justify-center gap-2">
                        {query.status !== "all" && <Button onClick={() => go({ status: "all" })}>Show all statuses</Button>}
                        <Button variant="outline" onClick={clearAll}>Clear filters</Button>
                      </div>
                    </>
                  ) : (
                    <>
                      <p className="mt-3 font-display text-xl">The first checked listings are on their way</p>
                      <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">Every listing is checked against the organiser&apos;s own page before it appears here. Know a good opportunity? Suggest it.</p>
                      <SuggestDialog publisher={publisher} trigger={<Button className="mt-5 gap-2"><Plus className="size-4" /> Suggest an opportunity</Button>} />
                    </>
                  )}
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {items.map((o) => <OpportunityCard key={o.id} o={o} />)}
                </div>
              )}
            </div>

            {pages > 1 && (
              <nav className="mt-8 flex items-center justify-center gap-2" aria-label="Pages">
                <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => go({ page: page - 1 }, true)}><ChevronLeft className="size-4" /> Previous</Button>
                <span className="px-3 text-sm tabular-nums text-muted-foreground">Page {page} of {pages}</span>
                <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => go({ page: page + 1 }, true)}>Next <ChevronRight className="size-4" /></Button>
              </nav>
            )}
          </div>
        </div>
      </section>

      {/* ── How we check ─────────────────────────────────────────────────── */}
      <section className="mx-auto max-w-6xl px-4 pt-20 sm:px-6" aria-labelledby="kd-trust">
        <div className="overflow-hidden rounded-3xl border border-border/70 bg-card">
          <div className="grid gap-0 lg:grid-cols-[1.1fr_1fr]">
            <div className="p-6 sm:p-10">
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-[var(--gold-600)] dark:text-[var(--gold-300)]"><ShieldCheck className="size-4" /> How we check</p>
              <h2 id="kd-trust" className="mt-2 font-display text-3xl tracking-tight">Three honest labels</h2>
              <p className="mt-2 text-sm text-muted-foreground">Every listing shows how far it has been checked, so you always know how much to rely on it.</p>
              <div className="mt-6 space-y-3">
                {(["VERIFIED", "SOURCE_LISTED", "COMMUNITY"] as Verification[]).map((v) => (
                  <div key={v} className="flex gap-3 rounded-2xl border border-border/60 p-4">
                    <div className="pt-0.5"><TrustBadge v={v} size="md" /></div>
                    <p className="text-sm leading-relaxed text-foreground/80">{verificationHelp(v, publisher)}</p>
                  </div>
                ))}
              </div>
              <p className="mt-6 rounded-2xl border border-[var(--gold-400)]/40 bg-[var(--gold-400)]/10 p-4 text-sm leading-relaxed">
                <strong className="font-semibold">Please note:</strong> {directoryDisclaimer(publisher)}
              </p>
            </div>
            <div className="border-t border-border/70 bg-gradient-to-br from-[var(--royal-50)] to-transparent p-6 sm:p-10 lg:border-l lg:border-t-0">
              <p className="text-sm font-semibold">What every listing shows</p>
              <ul className="mt-4 grid gap-2.5">
                {GOVERNANCE_FIELDS.map((f) => (
                  <li key={f} className="flex items-start gap-2.5 text-sm"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-hidden /> {f}</li>
                ))}
              </ul>
              <p className="mt-5 text-xs leading-relaxed text-muted-foreground">If a fact isn&apos;t published by the organiser, we say “not stated” rather than guess. Expired listings close automatically on their deadline.</p>
            </div>
          </div>
        </div>
      </section>

      {/* ── Initiatives ──────────────────────────────────────────────────── */}
      <section className="mx-auto max-w-6xl px-4 pt-20 sm:px-6" aria-labelledby="kd-init">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--gold-600)] dark:text-[var(--gold-300)]">Roadmap</p>
        <h2 id="kd-init" className="mt-1 font-display text-3xl tracking-tight">Eight flagship initiatives</h2>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">Each shows its real status, so nobody mistakes a plan for a service.</p>
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {INITIATIVES.map((i) => (
            <article key={i.name} className="flex flex-col rounded-2xl border border-border/70 bg-card p-5">
              <span className={`inline-flex w-fit items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                i.status === "live" ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300" : i.status === "rolling" ? "bg-sky-500/12 text-sky-700 dark:text-sky-300" : "bg-muted text-muted-foreground"
              }`}>
                <span aria-hidden className={`size-1.5 rounded-full ${i.status === "live" ? "bg-emerald-500" : i.status === "rolling" ? "bg-sky-500" : "bg-muted-foreground/60"}`} />
                {i.note}
              </span>
              <h3 className="mt-3 font-display text-lg leading-snug">{publisher} {i.name}</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{i.text}</p>
            </article>
          ))}
        </div>
      </section>

      {/* ── Principles ───────────────────────────────────────────────────── */}
      <section className="mx-auto max-w-6xl px-4 pt-20 sm:px-6" aria-labelledby="kd-principles">
        <h2 id="kd-principles" className="font-display text-3xl tracking-tight">Guided by international principles</h2>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">We follow these frameworks on our own initiative. None of these organisations runs, reviews or endorses this directory.</p>
        <div className="mt-6 grid gap-3 md:grid-cols-3">
          {[
            ["UNESCO Recommendation on Open Educational Resources (2019)", "Openly licensed learning materials that anyone may use, adapt and share.", "https://www.unesco.org/en/open-educational-resources"],
            ["UNESCO Open Solutions", "Open educational resources, open science, open data and free software.", "https://www.unesco.org/en/open-solutions"],
            ["UN Sustainable Development Goal 4", "Inclusive, equitable quality education and lifelong learning for all.", "https://sdgs.un.org/goals/goal4"],
          ].map(([t, d, href]) => (
            <a key={t} href={href} target="_blank" rel="noopener" className="group rounded-2xl border border-border/70 bg-card p-5 transition hover:border-[var(--royal-300)]/70">
              <Globe2 className="size-5 text-[var(--royal-500)]" aria-hidden />
              <p className="mt-3 font-semibold leading-snug">{t}</p>
              <p className="mt-1 text-sm text-muted-foreground">{d}</p>
              <span className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-primary">Read it <ArrowRight className="size-3.5 transition group-hover:translate-x-0.5" aria-hidden /></span>
            </a>
          ))}
        </div>
      </section>

      {/* ── Call to action ───────────────────────────────────────────────── */}
      <section className="mx-auto max-w-6xl px-4 pt-20 sm:px-6">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[oklch(0.36_0.16_294)] via-[oklch(0.30_0.13_293)] to-[oklch(0.24_0.10_292)] p-8 text-white sm:p-12">
          <div aria-hidden className="pointer-events-none absolute -bottom-24 -right-10 size-72 rounded-full bg-[var(--gold-400)]/25 blur-3xl" />
          <div className="relative grid gap-6 lg:grid-cols-[1.4fr_1fr] lg:items-center">
            <div>
              <h2 className="font-display text-3xl tracking-tight sm:text-4xl">Know an opportunity others should see?</h2>
              <p className="mt-2 max-w-xl text-white/75">Suggest it in under a minute. {publisher} checks every suggestion against the official page before it&apos;s published. It&apos;s free, always.</p>
            </div>
            <div className="flex flex-wrap gap-2 lg:justify-end">
              <SuggestDialog publisher={publisher} trigger={<Button size="lg" className="gap-2 bg-[var(--gold-400)] font-semibold text-[oklch(0.24_0.10_292)] hover:bg-[var(--gold-300)]"><MessageSquarePlus className="size-4" /> Suggest an opportunity</Button>} />
              <Button asChild size="lg" variant="ghost" className="gap-2 text-white hover:bg-white/10 hover:text-white">
                <a href="/directory/feed.xml"><Rss className="size-4" /> Follow (RSS)</a>
              </Button>
              <Button asChild size="lg" variant="ghost" className="gap-2 text-white hover:bg-white/10 hover:text-white">
                <a href="/api/knowledge-directory" target="_blank" rel="noopener"><Code2 className="size-4" /> Open data API</a>
              </Button>
              <Button asChild size="lg" variant="ghost" className="gap-2 text-white hover:bg-white/10 hover:text-white">
                <a href="/directory/sources"><BadgeCheck className="size-4" /> Our sources</a>
              </Button>
            </div>
          </div>
          <p className="relative mt-6 flex items-center gap-1.5 text-xs text-white/60"><BadgeCheck className="size-3.5" aria-hidden /> No paid placement. No fees to apply through this directory. Saves stay on your device unless you sign in to sync them.</p>
        </div>
      </section>
      <CompareTray kind="OPP" />
    </div>
  );
}
