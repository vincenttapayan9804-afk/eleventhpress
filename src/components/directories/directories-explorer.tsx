"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Filter, Globe2, Loader2, Plus, Search, SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { SingleSelect } from "@/components/directory/directory-home";
import { DIR_SORTS, dirQueryString, isFiltered, type DirQuery, type DirSort } from "@/lib/directories/query";
import { MAP_LAYERS } from "@/lib/directories/map-layers";
import { SOURCE_LABEL } from "@/lib/directories/source-labels";
import type { PublicRecord } from "@/lib/directories/types";
import { EntryCard, SavedButton, SuggestEntryDialog } from "./directories-client";
import { CompareTray, SaveSearchButton, WorldMap } from "@/components/directory/phase1-ui";

const SORT_LABEL: Record<DirSort, string> = { relevance: "Best match", name: "Name A to Z", newest: "Newest added", country: "Country" };

/** Option lists worked out on the server, so server and browser always agree. */
export interface DirFilterOptions {
  directories: [key: string, title: string][];
  categories: [name: string, count: number][];
  countries: [code: string, name: string, count: number][];
  sources: [key: string, count: number][];
  withPremium: number;
}

/** Pushes a new search into the URL (the page re-renders on the server). */
function useGo(query: DirQuery, fixedDir: string | null) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const go = (patch: Partial<DirQuery>, scrollTo?: HTMLElement | null) => {
    const next = { ...query, ...patch, page: patch.page ?? 1 };
    const base = fixedDir ? `/directories/${fixedDir}` : "/directories";
    start(() => router.push(`${base}${dirQueryString(next, !fixedDir)}`, { scroll: false }));
    scrollTo?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  return { go, pending };
}

/** The hero search bar: words, plus a directory picker on the hub. */
export function HeroSearch({ query, fixedDir = null, directories, placeholder, quick = [] }: { query: DirQuery; fixedDir?: string | null; directories?: [string, string][]; placeholder: string; quick?: [label: string, patch: Partial<DirQuery>][] }) {
  const { go, pending } = useGo(query, fixedDir);
  const [text, setText] = useState(query.q);
  const [shown, setShown] = useState(query.q);
  if (shown !== query.q) { setShown(query.q); setText(query.q); }
  const results = () => (typeof document === "undefined" ? null : document.getElementById("results"));
  return (
    <>
      <form
        role="search"
        onSubmit={(e) => { e.preventDefault(); go({ q: text.trim() }, results()); }}
        className="mt-8 flex max-w-3xl flex-col gap-2 rounded-2xl border border-white/15 bg-white/10 p-2 shadow-2xl shadow-black/20 backdrop-blur-xl sm:flex-row sm:items-center"
      >
        <label className="flex min-w-0 flex-1 items-center gap-2 rounded-xl bg-white px-3 text-foreground ring-[var(--gold-300)] focus-within:ring-2 dark:bg-[var(--royal-50)]">
          <Search className="size-5 shrink-0 text-muted-foreground" aria-hidden />
          <span className="sr-only">Search</span>
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} className="h-12 w-full min-w-0 truncate bg-transparent text-base outline-none placeholder:text-muted-foreground/80 focus:outline-none focus-visible:outline-none! focus-visible:ring-0" data-testid="dirs-search" />
          {text && <button type="button" onClick={() => { setText(""); go({ q: "" }); }} aria-label="Clear search" className="rounded-md p-1 text-muted-foreground hover:text-foreground"><X className="size-4" /></button>}
        </label>
        {directories && (
          <SingleSelect
            ariaLabel="Directory"
            value={query.dir ?? ""}
            onChange={(v) => go({ dir: v || null, category: null }, results())}
            placeholder="All directories"
            searchable
            options={directories.map(([value, label]) => ({ value, label }))}
            triggerClassName="flex h-12 items-center justify-between gap-2 rounded-xl border-0 bg-white/90 px-3 text-left text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-[var(--gold-300)] sm:w-56 sm:shrink-0 dark:bg-[var(--royal-50)]"
          />
        )}
        <Button type="submit" size="lg" className="h-12 rounded-xl bg-[var(--gold-400)] px-6 text-base font-semibold text-[oklch(0.24_0.10_292)] hover:bg-[var(--gold-300)]">
          {pending ? <Loader2 className="size-4 animate-spin" /> : "Search"}
        </Button>
      </form>
      {quick.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {quick.map(([label, patch]) => {
            const on = Object.entries(patch).every(([k, v]) => query[k as keyof DirQuery] === v);
            return (
              <button key={label} type="button" aria-pressed={on} onClick={() => go(on ? Object.fromEntries(Object.keys(patch).map((k) => [k, k === "premium" ? false : null])) : patch, results())}
                className={`rounded-full border px-3.5 py-1.5 text-sm transition ${on ? "border-[var(--gold-300)] bg-[var(--gold-300)] font-medium text-[oklch(0.24_0.10_292)]" : "border-white/20 bg-white/5 text-white/85 hover:border-white/40 hover:bg-white/10"}`}>
                {label}
              </button>
            );
          })}
        </div>
      )}
    </>
  );
}

function FilterPanel({ query, go, options, fixedDir }: { query: DirQuery; go: (p: Partial<DirQuery>) => void; options: DirFilterOptions; fixedDir: string | null }) {
  const label = "text-xs font-semibold uppercase tracking-wider text-muted-foreground";
  return (
    <div className="space-y-5">
      {!fixedDir && (
        <div className="space-y-2">
          <label htmlFor="gd-dir" className={label}>Directory</label>
          <SingleSelect id="gd-dir" value={query.dir ?? ""} onChange={(v) => go({ dir: v || null, category: null })} placeholder="All directories" searchable options={options.directories.map(([value, l]) => ({ value, label: l }))} />
        </div>
      )}
      <div className="space-y-2">
        <label htmlFor="gd-cat" className={label}>Category</label>
        <SingleSelect id="gd-cat" value={query.category ?? ""} onChange={(v) => go({ category: v || null })} placeholder="Any category" searchable={options.categories.length > 8} options={options.categories.map(([c, n]) => ({ value: c, label: `${c} (${n})` }))} />
      </div>
      <div className="space-y-2">
        <label htmlFor="gd-country" className={label}>Country</label>
        <SingleSelect id="gd-country" value={query.country ?? ""} onChange={(v) => go({ country: v || null })} placeholder="Any country" searchable options={options.countries.map(([c, n, k]) => ({ value: c, label: `${n} (${k})` }))} />
      </div>
      <div className="space-y-2">
        <label htmlFor="gd-source" className={label}>Source</label>
        <SingleSelect id="gd-source" value={query.source ?? ""} onChange={(v) => go({ source: v || null })} placeholder="Any source" options={options.sources.map(([s, n]) => ({ value: s, label: `${SOURCE_LABEL[s] ?? s} (${n})` }))} />
      </div>
      <label className="flex cursor-pointer items-start gap-2.5 text-sm">
        <input type="checkbox" checked={query.premium} onChange={() => go({ premium: !query.premium })} className="mt-0.5 size-4 rounded border-border accent-[var(--royal-600)]" data-testid="dirs-premium" />
        <span>Has premium data <span className="block text-[11px] leading-snug text-muted-foreground">Fields read from an open registry, such as access policies or fees.</span></span>
      </label>
    </div>
  );
}

/** Results with filters, sort, active filter chips, saved list and pages. */
export function DirectoryResults({ items, total, page, pages, query, options, fixedDir = null, publisher, title, mapCounts }: {
  items: PublicRecord[]; total: number; page: number; pages: number; query: DirQuery; options: DirFilterOptions; fixedDir?: string | null; publisher: string; title?: string;
  /** Results per country for this search (ignoring its country filter), so the map matches the list. */
  mapCounts?: { counts: Record<string, number>; international: number; total: number };
}) {
  const { go: push, pending } = useGo(query, fixedDir);
  const [showMap, setShowMap] = useState(false);
  const top = useRef<HTMLElement>(null);
  const go = (p: Partial<DirQuery>, scroll = false) => push(p, scroll ? top.current : null);
  const names = Object.fromEntries(options.directories);
  const countryLabel = (c: string) => options.countries.find(([k]) => k === c)?.[1] ?? c;
  const active: { label: string; clear: Partial<DirQuery> }[] = [
    ...(query.q ? [{ label: `“${query.q}”`, clear: { q: "" } }] : []),
    ...(query.dir && !fixedDir ? [{ label: names[query.dir] ?? query.dir, clear: { dir: null, category: null } }] : []),
    ...(query.category ? [{ label: query.category, clear: { category: null } }] : []),
    ...(query.country ? [{ label: countryLabel(query.country), clear: { country: null } }] : []),
    ...(query.source ? [{ label: `From ${SOURCE_LABEL[query.source] ?? query.source}`, clear: { source: null } }] : []),
    ...(query.premium ? [{ label: "Has premium data", clear: { premium: false } }] : []),
    ...query.layers.map((k) => ({ label: MAP_LAYERS.find((l) => l.key === k)?.label ?? k, clear: { layers: query.layers.filter((x) => x !== k) } })),
    ...(query.city ? [{ label: `In ${query.city}`, clear: { city: null } }] : []),
  ];
  const clearAll = () => go({ q: "", dir: fixedDir ? query.dir : null, category: null, country: null, source: null, premium: false, layers: [], city: null });
  const filterCount = active.filter((a) => !a.label.startsWith("“")).length;
  const from = total === 0 ? 0 : (page - 1) * 24 + 1;

  return (
    <section ref={top} id="results" className="mx-auto max-w-6xl scroll-mt-24 px-4 pt-14 sm:px-6" aria-labelledby="gd-results">
      <div className="lg:grid lg:grid-cols-[240px_1fr] lg:gap-8">
        <aside className="hidden lg:block">
          <div className="sticky top-24 rounded-2xl border border-border/70 bg-card p-5">
            <p className="mb-4 flex items-center gap-2 text-sm font-semibold"><SlidersHorizontal className="size-4" /> Filters</p>
            <FilterPanel query={query} go={(p) => go(p)} options={options} fixedDir={fixedDir} />
          </div>
        </aside>

        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h2 id="gd-results" className="font-display text-2xl tracking-tight">
              {title ?? `${total.toLocaleString("en")} ${total === 1 ? "entry" : "entries"}`}
            </h2>
            {pending && <Loader2 className="size-4 animate-spin text-muted-foreground" aria-label="Updating" />}
            <div className="ml-auto flex flex-wrap items-center gap-2">
              <Sheet>
                <SheetTrigger asChild>
                  <Button variant="outline" className="gap-2 lg:hidden"><Filter className="size-4" /> Filters{filterCount > 0 && <span className="rounded-full bg-primary px-1.5 text-xs text-primary-foreground">{filterCount}</span>}</Button>
                </SheetTrigger>
                <SheetContent side="left" className="w-full overflow-y-auto sm:max-w-sm">
                  <SheetHeader><SheetTitle>Filters</SheetTitle><SheetDescription>Results update as you choose.</SheetDescription></SheetHeader>
                  <div className="px-4 pb-8"><FilterPanel query={query} go={(p) => go(p)} options={options} fixedDir={fixedDir} /></div>
                </SheetContent>
              </Sheet>
              <SingleSelect ariaLabel="Sort" value={query.sort} onChange={(v) => go({ sort: v as DirSort })} className="w-44" options={DIR_SORTS.map((k) => ({ value: k, label: SORT_LABEL[k] }))} />
              <Button variant="outline" className="gap-2" aria-pressed={showMap} onClick={() => setShowMap((v) => !v)} data-testid="gd-map-toggle">
                <Globe2 className="size-4" /> {showMap ? "Hide map" : "Map"}
              </Button>
              <SavedButton directoryNames={names} />
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <SaveSearchButton kind="DIR_SEARCH" query={dirQueryString({ ...query, page: 1, sort: "relevance" }).replace(/^\?/, "")} className="h-9" />
            <span className="text-xs text-muted-foreground">Get an email when new organisations match this search.</span>
          </div>
          {showMap && (
            <div className="mt-4">
              <WorldMap
                counts={mapCounts?.counts ?? Object.fromEntries(options.countries.map(([c, , n]) => [c, n]))}
                selected={query.country}
                onPick={(c) => go({ country: query.country === c ? null : c }, true)}
                noun={["result", "results"]}
                note={mapCounts
                  ? `${query.country ? "Results for this search in every country (your country filter is set aside here, so you can switch)" : "Where this search's results are based"}: ${(mapCounts.total - mapCounts.international).toLocaleString("en")} in a single country${mapCounts.international ? ` and ${mapCounts.international.toLocaleString("en")} international bodies` : ""}. Click a country to filter, or again to clear.`
                  : "Entries by the country of the organisation. Click a country to filter."}
              />
              <a href={`/directories/map${fixedDir ? `?dir=${fixedDir}` : ""}`} className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-[var(--royal-700)] underline-offset-2 hover:underline dark:text-[var(--royal-300)]">Open the full Global Intelligence Map</a>
            </div>
          )}
          {title && <p className="mt-1 text-sm text-muted-foreground" aria-live="polite">{total === 0 ? "No entries" : `Showing ${from.toLocaleString("en")}–${(from + items.length - 1).toLocaleString("en")} of ${total.toLocaleString("en")}`}</p>}
          {!title && total > 0 && <p className="mt-1 text-sm text-muted-foreground" aria-live="polite">Showing {from.toLocaleString("en")}–{(from + items.length - 1).toLocaleString("en")}</p>}

          {options.withPremium > 0 && !query.premium && (
            <button type="button" onClick={() => go({ premium: true })} className="mt-3 inline-flex items-center rounded-full border border-[var(--gold-400)]/50 bg-[var(--gold-400)]/10 px-3 py-1 text-xs font-medium text-[var(--gold-700)] transition hover:bg-[var(--gold-400)]/20 dark:text-[var(--gold-300)]">
              {options.withPremium.toLocaleString("en")} with premium data
            </button>
          )}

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
              <div className="rounded-2xl border border-dashed border-[var(--royal-300)]/60 bg-gradient-to-br from-[var(--royal-50)] to-transparent p-10 text-center">
                <p className="font-display text-xl">Nothing matches {isFiltered(query) ? "these filters" : "yet"}</p>
                <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">Try fewer filters, or suggest an organisation. New entries arrive from the open registries every day.</p>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  {isFiltered(query) && <Button variant="outline" onClick={clearAll}>Clear filters</Button>}
                  <SuggestEntryDialog publisher={publisher} directories={options.directories} defaultDirectory={fixedDir ?? query.dir ?? undefined} trigger={<Button className="gap-2"><Plus className="size-4" /> Suggest an organisation</Button>} />
                </div>
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {items.map((e) => <EntryCard key={e.id} e={e} showDirectory={fixedDir ? undefined : names[e.collection]} />)}
              </div>
            )}
          </div>

          {pages > 1 && (
            <nav className="mt-8 flex items-center justify-center gap-2" aria-label="Pages">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => go({ page: page - 1 }, true)}><ChevronLeft className="size-4" /> Previous</Button>
              <span className="px-3 text-sm tabular-nums text-muted-foreground">Page {page} of {pages.toLocaleString("en")}</span>
              <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => go({ page: page + 1 }, true)}>Next <ChevronRight className="size-4" /></Button>
            </nav>
          )}
        </div>
      </div>
      <CompareTray kind="ORG" />
    </section>
  );
}
