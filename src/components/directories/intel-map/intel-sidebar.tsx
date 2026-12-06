"use client";

/**
 * The intelligence panel beside the map: five tabs that follow what is
 * selected (the world, one country, or international bodies).
 * Listing counts measure this directory's coverage; real-world indicators
 * come from the World Bank and are always shown apart from them.
 */
import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, BarChart3, Bookmark, BookmarkCheck, Building2, Check, Copy, Download, FileText, Globe2, Loader2, Network, Plus, Printer, Scale, X } from "lucide-react";
import { toast } from "sonner";
import { MAP_LAYERS, RELATION_LABEL, INTERNATIONAL_GROUPS, CONTINENTS, RESEARCH_LAYERS } from "@/lib/directories/map-layers";
import { WORLD_INDICATORS, type WorldIndicators } from "@/lib/directories/world-indicators";
import { SOURCE_LABEL } from "@/lib/directories/source-labels";
import type { CountryIntel, CountryRow, InternationalIntel, MapOverview } from "@/lib/directories/map-server";
import { SaveSearchButton } from "@/components/directory/phase1-ui";

export type Tab = "overview" | "entities" | "insights" | "network" | "reports";
export const TABS: { key: Tab; label: string }[] = [
  { key: "overview", label: "Overview" },
  { key: "entities", label: "Entities" },
  { key: "insights", label: "Insights" },
  { key: "network", label: "Network" },
  { key: "reports", label: "Reports" },
];

const fmt = (n: number) => n.toLocaleString("en");
/** A country's name, even for countries with no listings yet (so never a bare code like "GL"). */
function countryLabel(code: string, byCode?: Record<string, CountryRow>): string {
  if (byCode?.[code]) return byCode[code].name;
  try { return new Intl.DisplayNames(["en"], { type: "region" }).of(code) ?? code; } catch { return code; }
}
const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);
const LAYER = Object.fromEntries(MAP_LAYERS.map((l) => [l.key, l]));

export function sumLayers(row: Pick<CountryRow, "layers" | "total"> | undefined, layers: string[]): number {
  if (!row) return 0;
  return layers.length ? layers.reduce((s, k) => s + (row.layers[k] ?? 0), 0) : row.total;
}

export function relTime(iso: string | null): string {
  if (!iso) return "not yet";
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 30) return `${days} days ago`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

/**
 * The directory page that lists one layer in one country, with exactly the
 * records the map counts. A layer that is one directory (or one category of
 * it) opens that directory; a layer spanning several opens the layer filter.
 */
function layerHref(layer: string, country: string | null, filters = ""): string {
  const ms = LAYER[layer]?.match ?? [];
  const qs = new URLSearchParams(filters);
  if (ms.length === 1 && (ms[0].categories?.length ?? 1) === 1) {
    qs.set("dir", ms[0].collection);
    if (ms[0].categories) qs.set("category", ms[0].categories[0]);
  } else qs.set("layer", layer);
  if (country) qs.set("country", country);
  return `/directories?${qs.toString()}#results`;
}

/** Filters the directory pages understand (data source and registry details), taken from the map's export query. */
function dirFilters(exportQuery: string, layers: string[] = []): string {
  const from = new URLSearchParams(exportQuery);
  const qs = new URLSearchParams();
  for (const k of ["source", "premium"]) { const v = from.get(k); if (v) qs.set(k, v); }
  if (layers.length) qs.set("layer", layers.join(","));
  return qs.toString();
}

export interface SidebarProps {
  overview: MapOverview;
  /** Links between countries for the chosen layers. */
  edges: { a: string; b: string; n: number }[];
  continent: string | null;
  selection: string | null; // country code, "INTL", or null for the world
  layers: string[];
  values: Record<string, number>;
  intel: CountryIntel | null;
  intelLoading: boolean;
  intl: InternationalIntel | null;
  indicators: WorldIndicators;
  compare: string[];
  bookmarks: string[];
  savedViews: { name: string; url: string }[];
  tab: Tab;
  exportQuery: string;
  onTab: (t: Tab) => void;
  onPick: (code: string | null) => void;
  onToggleCompare: (code: string) => void;
  onToggleBookmark: (code: string) => void;
  onSaveView: (name: string) => void;
  onRemoveView: (url: string) => void;
  viewUrl: string;
}

export function IntelSidebar(p: SidebarProps) {
  const byCode = useMemo(() => Object.fromEntries(p.overview.countries.map((c) => [c.code, c])), [p.overview]);
  const row = p.selection && p.selection !== "INTL" ? byCode[p.selection] : undefined;
  const title = p.selection === "INTL" ? "International bodies" : p.selection ? row?.name ?? p.intel?.name ?? countryLabel(p.selection) : p.continent ? `${p.continent} overview` : "Global overview";
  const sub = p.selection === "INTL" ? "No single country" : p.selection ? [row?.subregion ?? p.intel?.subregion, row?.continent ?? p.intel?.continent].filter(Boolean).join(" · ") : p.continent ? "Countries in this continent" : "Every country in the directory";

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="border-b border-border/70 px-4 pb-3 pt-4">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <h2 className="truncate font-display text-xl tracking-tight" data-testid="intel-title">{title}</h2>
            <p className="truncate text-xs text-muted-foreground">{sub}</p>
          </div>
          {p.selection && p.selection !== "INTL" && (
            <>
              <button type="button" onClick={() => p.onToggleBookmark(p.selection!)} aria-pressed={p.bookmarks.includes(p.selection)} title="Add to my watchlist on this device" className="rounded-lg border border-border/70 p-1.5 text-muted-foreground hover:text-foreground">
                {p.bookmarks.includes(p.selection) ? <BookmarkCheck className="size-4 text-[var(--gold-600)]" /> : <Bookmark className="size-4" />}
                <span className="sr-only">Watchlist</span>
              </button>
              <button type="button" onClick={() => p.onToggleCompare(p.selection!)} aria-pressed={p.compare.includes(p.selection)} title="Compare" className={`rounded-lg border p-1.5 ${p.compare.includes(p.selection) ? "border-primary bg-primary text-primary-foreground" : "border-border/70 text-muted-foreground hover:text-foreground"}`}>
                <Scale className="size-4" /><span className="sr-only">Compare</span>
              </button>
            </>
          )}
          {p.selection && (
            <button type="button" onClick={() => p.onPick(null)} className="rounded-lg border border-border/70 p-1.5 text-muted-foreground hover:text-foreground" title="Back to the world view">
              <X className="size-4" /><span className="sr-only">Close</span>
            </button>
          )}
        </div>
        {p.selection && p.selection !== "INTL" && <span className="mt-2 inline-block rounded-full bg-[var(--royal-100)] px-2 py-0.5 text-[11px] font-medium text-[var(--royal-700)]">Country overview</span>}
        <div role="tablist" aria-label="Intelligence" className="-mx-1 mt-3 flex gap-0.5 overflow-x-auto">
          {TABS.map((t) => (
            <button key={t.key} role="tab" type="button" aria-selected={p.tab === t.key} onClick={() => p.onTab(t.key)} data-testid={`tab-${t.key}`}
              className={`shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${p.tab === t.key ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}>
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 text-sm" role="tabpanel">
        {p.selection && p.selection !== "INTL" && p.intelLoading && !p.intel && <p className="flex items-center gap-2 text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Loading {title}…</p>}
        {p.tab === "overview" && <OverviewTab {...p} row={row} byCode={byCode} />}
        {p.tab === "entities" && <EntitiesTab {...p} row={row} />}
        {p.tab === "insights" && <InsightsTab {...p} row={row} byCode={byCode} />}
        {p.tab === "network" && <NetworkTab {...p} />}
        {p.tab === "reports" && <ReportsTab {...p} row={row} byCode={byCode} />}
      </div>
    </div>
  );
}

type TabProps = SidebarProps & { row?: CountryRow; byCode?: Record<string, CountryRow> };

// ── Shared pieces ──────────────────────────────────────────────────────────

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-xl border border-border/70 bg-muted/30 p-3">
      <p className="font-display text-2xl tabular-nums tracking-tight">{value}</p>
      <p className="mt-0.5 text-xs text-muted-foreground">{label}</p>
      {note && <p className="mt-1 text-[11px] leading-snug text-muted-foreground/80">{note}</p>}
    </div>
  );
}

function Section({ title, children, note }: { title: string; children: React.ReactNode; note?: string }) {
  return (
    <section className="mt-5 first:mt-0">
      <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">{title}</h3>
      <div className="mt-2">{children}</div>
      {note && <p className="mt-2 text-[11px] leading-snug text-muted-foreground">{note}</p>}
    </section>
  );
}

function Bar({ label, value, max, right, onClick }: { label: string; value: number; max: number; right?: string; onClick?: () => void }) {
  const inner = (
    <>
      <span className="flex justify-between gap-2 text-xs"><span className="truncate">{label}</span><span className="shrink-0 tabular-nums text-muted-foreground">{right ?? fmt(value)}</span></span>
      <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-[var(--royal-500)]" style={{ width: `${max > 0 ? Math.max(2, (value / max) * 100) : 0}%` }} /></span>
    </>
  );
  return onClick ? <button type="button" onClick={onClick} className="block w-full rounded-md px-1 py-1 text-left hover:bg-muted/60">{inner}</button> : <div className="px-1 py-1">{inner}</div>;
}

const COVERAGE_NOTE = "These figures measure how much of a country this directory covers. More listings does not mean a country has more institutions or research capacity.";

// ── Overview ───────────────────────────────────────────────────────────────

function OverviewTab(p: TabProps) {
  const o = p.overview;
  if (p.selection === "INTL") return <InternationalOverview {...p} />;
  if (!p.selection) {
    const shown = Object.values(p.values).reduce((a, b) => a + b, 0);
    const countries = Object.values(p.values).filter((n) => n > 0).length;
    const byContinent = (p.continent ? CONTINENTS.filter((c) => c === p.continent) : CONTINENTS).map((c) => ({ c, n: o.countries.filter((r) => r.continent === c).reduce((s, r) => s + sumLayers(r, p.layers), 0) }));
    const top = Object.entries(p.values).sort((a, b) => b[1] - a[1]).slice(0, 10);
    const latest = o.countries.reduce<string | null>((m, r) => (r.lastRefreshed && (!m || r.lastRefreshed > m) ? r.lastRefreshed : m), null);
    const curated = o.countries.reduce((s, r) => s + r.curated, 0);
    const verified = o.countries.reduce((s, r) => s + r.verified, 0);
    const all = o.countries.reduce((s, r) => s + r.total, 0);
    return (
      <>
        <div className="grid grid-cols-2 gap-2">
          <Stat label="Listings on the map" value={fmt(shown)} />
          <Stat label="Countries covered" value={fmt(countries)} />
          <button type="button" onClick={() => p.onPick("INTL")} className="text-left"><Stat label="International bodies" value={fmt(o.international)} note="Open the international view" /></button>
          <Stat label="Opportunities open worldwide" value={fmt(o.worldwideOpportunities)} />
        </div>
        <Section title="Directory coverage by continent" note={COVERAGE_NOTE}>
          {byContinent.map((r) => <Bar key={r.c} label={r.c} value={r.n} max={Math.max(...byContinent.map((x) => x.n))} />)}
        </Section>
        <Section title="Most listings">
          {top.map(([c, n]) => <Bar key={c} label={countryLabel(c, p.byCode)} value={n} max={top[0]?.[1] ?? 1} onClick={() => p.onPick(c)} />)}
        </Section>
        <Section title="Data freshness">
          <Freshness latest={latest} total={all} curated={curated} verified={verified} />
        </Section>
      </>
    );
  }
  const r = p.row;
  const intel = p.intel;
  const total = sumLayers(r, p.layers);
  const research = RESEARCH_LAYERS.filter((k) => k !== "publishers").reduce((s, k) => s + (r?.layers[k] ?? 0), 0);
  const rank = Object.entries(p.values).sort((a, b) => b[1] - a[1]).findIndex(([c]) => c === p.selection) + 1;
  const globalShown = Object.values(p.values).reduce((a, b) => a + b, 0);
  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        <Stat label="Organisations listed" value={fmt(total)} note={p.layers.length ? "In the selected layers" : undefined} />
        <Stat label="Research institutions" value={fmt(research)} note="Research centres, repositories and infrastructure" />
        <Stat label="Educational institutions" value={fmt(r?.layers.universities ?? 0)} />
        <Stat label="Funding opportunities" value={fmt(r?.opportunities ?? 0)} note={`Only for applicants from here, plus ${fmt(o.worldwideOpportunities)} open worldwide`} />
      </div>

      <Section title="Directory coverage scorecard" note={COVERAGE_NOTE}>
        <div className="grid grid-cols-2 gap-x-4 text-xs">
          <p className="py-1 text-muted-foreground">Share of map listings</p><p className="py-1 text-right tabular-nums">{globalShown ? ((total / globalShown) * 100).toFixed(1) : "0"}%</p>
          <p className="py-1 text-muted-foreground">Rank among countries</p><p className="py-1 text-right tabular-nums">{rank > 0 ? `${rank} of ${Object.values(p.values).filter((n) => n > 0).length}` : "—"}</p>
        </div>
        {r && (
          <div className="mt-2">
            <Bar label="Records with a city" value={r.withCity} max={r.total} right={`${pct(r.withCity, r.total)}%`} />
            <Bar label="Records with map coordinates" value={r.withCoordinates} max={r.total} right={`${pct(r.withCoordinates, r.total)}%`} />
            <Bar label="Records with registry details" value={r.withPremium} max={r.total} right={`${pct(r.withPremium, r.total)}%`} />
            <Bar label="Officially verified by hand" value={r.verified} max={r.total} right={`${pct(r.verified, r.total)}%`} />
          </div>
        )}
      </Section>

      <Section title="Data freshness">
        <Freshness latest={r?.lastRefreshed ?? null} total={r?.total ?? 0} curated={r?.curated ?? 0} verified={r?.verified ?? 0} />
        {intel && intel.sources.length > 0 && (
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {intel.sources.map((s) => <li key={s.source} className="rounded-full border border-border/70 px-2 py-0.5 text-[11px]">{s.source === "CURATED" ? "Curated by hand" : SOURCE_LABEL[s.source] ?? s.source} <span className="tabular-nums text-muted-foreground">{fmt(s.n)}</span></li>)}
          </ul>
        )}
      </Section>

      <WorldIndicatorsBox code={p.selection} indicators={p.indicators} />

      <Section title="Explore country intelligence">
        <ul className="divide-y divide-border/60 rounded-xl border border-border/70">
          {MAP_LAYERS.map((l) => {
            const n = r?.layers[l.key] ?? 0;
            return (
              <li key={l.key}>
                <Link href={layerHref(l.key, p.selection, dirFilters(p.exportQuery))} className={`flex items-center justify-between gap-2 px-3 py-2 text-xs hover:bg-muted/50 ${n ? "" : "text-muted-foreground"}`}>
                  <span>{l.label}</span><span className="flex items-center gap-1 tabular-nums">{fmt(n)} <ArrowUpRight className="size-3 opacity-60" /></span>
                </Link>
              </li>
            );
          })}
          <li className="flex items-center justify-between gap-2 px-3 py-2 text-xs text-muted-foreground"><span>Professionals and experts</span><span>Not in the directory yet</span></li>
        </ul>
      </Section>

      {intel && intel.cities.length > 0 && (
        <Section title="Cities with the most listings">
          {intel.cities.slice(0, 8).map((c) => (
            <Link key={c.city} href={`/directories?${new URLSearchParams({ ...Object.fromEntries(new URLSearchParams(dirFilters(p.exportQuery, p.layers))), country: p.selection!, city: c.city })}#results`} className="block"><Bar label={c.city} value={c.n} max={intel.cities[0].n} /></Link>
          ))}
        </Section>
      )}
      {intel && intel.regions.length > 0 && (
        <Section title="Regions" note="Regions as GeoNames records them, via ROR (CC BY 4.0).">
          {intel.regions.slice(0, 6).map((c) => <Bar key={c.region} label={c.region} value={c.n} max={intel.regions[0].n} />)}
        </Section>
      )}
    </>
  );
}

function Freshness({ latest, total, curated, verified }: { latest: string | null; total: number; curated: number; verified: number }) {
  return (
    <ul className="space-y-1.5 text-xs">
      <li className="flex justify-between gap-2"><span className="text-muted-foreground">Last refreshed from source</span><span>{relTime(latest)}</span></li>
      <li className="flex justify-between gap-2"><span className="text-muted-foreground">Read from official open registries</span><span className="tabular-nums">{fmt(total - curated)}</span></li>
      <li className="flex justify-between gap-2"><span className="text-muted-foreground">Curated by hand from official sites</span><span className="tabular-nums">{fmt(curated)}</span></li>
      <li className="flex justify-between gap-2"><span className="text-muted-foreground">Officially verified</span><span className="tabular-nums">{fmt(verified)}</span></li>
      <li className="pt-1 text-[11px] leading-snug text-muted-foreground">Registry records are read automatically, not checked by hand. Always confirm details on the organisation&apos;s own website.</li>
    </ul>
  );
}

function fmtIndicator(v: number, digits: number) {
  if (digits === 0 && v >= 1e9) return `${(v / 1e9).toFixed(2)} billion`;
  if (digits === 0 && v >= 1e6) return `${(v / 1e6).toFixed(1)} million`;
  return v.toLocaleString("en", { maximumFractionDigits: digits });
}

function WorldIndicatorsBox({ code, indicators }: { code: string; indicators: WorldIndicators }) {
  const vals = indicators.byCountry[code] ?? {};
  const any = WORLD_INDICATORS.some((i) => vals[i.key]);
  return (
    <section className="mt-5 rounded-xl border border-dashed border-border p-3" data-testid="world-indicators">
      <h3 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground"><Globe2 className="size-3.5" /> Real-world indicators</h3>
      <p className="mt-1 text-[11px] leading-snug text-muted-foreground">Independent of our listings. Latest values published by the World Bank.</p>
      {!indicators.available ? (
        <p className="mt-2 text-xs text-muted-foreground">The World Bank&apos;s data service couldn&apos;t be reached just now, so no figures are shown. Try again later.</p>
      ) : !any ? (
        <p className="mt-2 text-xs text-muted-foreground">The World Bank publishes no recent figures for this country.</p>
      ) : (
        <dl className="mt-2 space-y-1.5 text-xs">
          {WORLD_INDICATORS.map((i) => {
            const v = vals[i.key];
            return (
              <div key={i.key} className="flex justify-between gap-3">
                <dt className="text-muted-foreground">{i.label}</dt>
                <dd className="text-right tabular-nums">{v ? <>{fmtIndicator(v.value, i.digits)} <span className="text-muted-foreground">{i.unit === "people" || i.unit === "articles a year" ? "" : i.unit} ({v.year})</span></> : <span className="text-muted-foreground">No recent figure</span>}</dd>
              </div>
            );
          })}
        </dl>
      )}
      <p className="mt-2 text-[11px] text-muted-foreground">Source: <a href={indicators.sourceUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">{indicators.source}</a>, {indicators.licence}.</p>
    </section>
  );
}

function InternationalOverview(p: TabProps) {
  const i = p.intl;
  if (!i) return <p className="flex items-center gap-2 text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Loading international bodies…</p>;
  const max = Math.max(1, ...INTERNATIONAL_GROUPS.map((g) => i.groups[g.key]?.n ?? 0));
  return (
    <>
      <p className="text-xs leading-relaxed text-muted-foreground">Multilateral organisations, development agencies, global networks and international associations. They work across borders, so they get their own place here rather than being left off the map.</p>
      <div className="mt-3 grid grid-cols-2 gap-2"><Stat label="International bodies" value={fmt(i.total)} /><Stat label="Countries hosting a headquarters" value={fmt(i.headquarters.length)} /></div>
      <Section title="Kinds of international body">
        {INTERNATIONAL_GROUPS.map((g) => <Bar key={g.key} label={g.label} value={i.groups[g.key]?.n ?? 0} max={max} />)}
      </Section>
      {i.headquarters.length > 0 && (
        <Section title="Headquarters by country" note="Where a registry gives a country, we treat it as the headquarters. Regional offices and other operating locations are not recorded yet.">
          {i.headquarters.slice(0, 10).map((h) => <Bar key={h.code} label={h.name} value={h.n} max={i.headquarters[0].n} onClick={() => p.onPick(h.code)} />)}
        </Section>
      )}
    </>
  );
}

// ── Entities ───────────────────────────────────────────────────────────────

function EntityLink({ e, where }: { e: { collection: string; slug: string; name: string; category: string; city: string | null; source: string; verification: string }; where?: string | null }) {
  return (
    <li className="py-2">
      <Link href={`/directories/${e.collection}/${e.slug}`} className="font-medium leading-snug hover:underline">{e.name}</Link>
      <p className="mt-0.5 text-[11px] text-muted-foreground">
        {e.category}{e.city ? ` · ${e.city}` : ""}{where ? ` · HQ ${where}` : ""} · {e.source === "CURATED" ? "Curated by hand" : `From ${SOURCE_LABEL[e.source] ?? e.source}`} · {e.verification === "VERIFIED" ? "Officially verified" : e.verification === "COMMUNITY" ? "Community-submitted" : "Source-listed"}
      </p>
    </li>
  );
}

function EntitiesTab(p: TabProps) {
  if (p.selection === "INTL") {
    if (!p.intl) return null;
    return (
      <>
        {INTERNATIONAL_GROUPS.filter((g) => p.intl!.groups[g.key]?.n).map((g) => (
          <Section key={g.key} title={`${g.label} (${fmt(p.intl!.groups[g.key].n)})`}>
            <ul className="divide-y divide-border/60">{p.intl!.groups[g.key].entities.map((e) => <EntityLink key={`${e.collection}/${e.slug}`} e={e} where={e.hq} />)}</ul>
          </Section>
        ))}
      </>
    );
  }
  if (!p.selection) {
    return (
      <>
        <p className="text-xs text-muted-foreground">Pick a country on the map, or from the list below, to see its institutions, organisations and research centres.</p>
        <Section title="Listings by layer">
          {MAP_LAYERS.map((l) => <Bar key={l.key} label={l.label} value={p.overview.layerTotals[l.key] ?? 0} max={Math.max(...Object.values(p.overview.layerTotals))} />)}
        </Section>
      </>
    );
  }
  const intel = p.intel;
  if (!intel) return null;
  const keys = MAP_LAYERS.map((l) => l.key).filter((k) => intel.entities[k]?.length);
  if (!keys.length) return <p className="text-muted-foreground">No listings for this country in the selected layers yet.</p>;
  return (
    <>
      {keys.map((k) => (
        <Section key={k} title={`${LAYER[k].label} (${fmt(p.row?.layers[k] ?? 0)})`}>
          <ul className="divide-y divide-border/60">{intel.entities[k].map((e) => <EntityLink key={`${e.collection}/${e.slug}`} e={e} />)}</ul>
          {(p.row?.layers[k] ?? 0) > intel.entities[k].length && <Link href={layerHref(k, p.selection, dirFilters(p.exportQuery))} className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-[var(--royal-700)] hover:underline">See all {fmt(p.row?.layers[k] ?? 0)} in the directory <ArrowUpRight className="size-3" /></Link>}
        </Section>
      ))}
      <Section title="Professionals and experts"><p className="text-xs text-muted-foreground">Not in the directory yet. We only list people who choose to be listed.</p></Section>
    </>
  );
}

// ── Insights ───────────────────────────────────────────────────────────────

function InsightsTab(p: TabProps) {
  const o = p.overview;
  const [gapLayer, setGapLayer] = useState(MAP_LAYERS[0].key);
  const allTotal = o.countries.reduce((s, r) => s + r.total, 0);
  const share = (k: string) => (allTotal ? o.countries.reduce((s, r) => s + (r.layers[k] ?? 0), 0) / allTotal : 0);
  const set = [...new Set([...(p.selection && p.selection !== "INTL" ? [p.selection] : []), ...p.compare])].slice(0, 5);
  const history = p.selection && p.selection !== "INTL" ? p.intel?.history ?? [] : o.history;
  const histMax = Math.max(1, ...history.map((h) => h.added));

  const countryGaps = p.row ? MAP_LAYERS.map((l) => ({ l, actual: p.row!.layers[l.key] ?? 0, expected: p.row!.total * share(l.key) })).filter((g) => g.expected >= 3 && g.actual < g.expected * 0.5) : [];
  const globalGaps = o.countries
    .filter((r) => r.total >= 20)
    .map((r) => ({ r, actual: r.layers[gapLayer] ?? 0, expected: r.total * share(gapLayer) }))
    .filter((g) => g.expected >= 2 && g.actual < g.expected * 0.5)
    .sort((a, b) => (b.expected - b.actual) - (a.expected - a.actual))
    .slice(0, 10);

  return (
    <>
      <Section title="Country comparison" note={set.length < 2 ? "Use the compare button on any country (up to five) to line them up here." : COVERAGE_NOTE}>
        {set.length === 0 ? <p className="text-xs text-muted-foreground">Nothing to compare yet.</p> : (
          <div className="-mx-1 overflow-x-auto">
            <table className="w-full min-w-[320px] text-xs">
              <thead><tr className="text-left text-muted-foreground"><th className="px-1 py-1 font-medium">Listings</th>{set.map((c) => <th key={c} className="px-1 py-1 text-right font-medium"><button type="button" onClick={() => p.onPick(c)} className="hover:underline">{countryLabel(c, p.byCode)}</button>{p.compare.includes(c) && <button type="button" onClick={() => p.onToggleCompare(c)} className="ml-1 align-middle text-muted-foreground hover:text-foreground" aria-label={`Remove ${c} from comparison`}><X className="inline size-3" /></button>}</th>)}</tr></thead>
              <tbody>
                {MAP_LAYERS.map((l) => (
                  <tr key={l.key} className="border-t border-border/50"><td className="px-1 py-1">{l.short}</td>{set.map((c) => <td key={c} className="px-1 py-1 text-right tabular-nums">{fmt(p.byCode?.[c]?.layers[l.key] ?? 0)}</td>)}</tr>
                ))}
                <tr className="border-t border-border font-medium"><td className="px-1 py-1">All layers</td>{set.map((c) => <td key={c} className="px-1 py-1 text-right tabular-nums">{fmt(p.byCode?.[c]?.total ?? 0)}</td>)}</tr>
                <tr className="border-t border-border/50"><td className="px-1 py-1">Country-specific opportunities</td>{set.map((c) => <td key={c} className="px-1 py-1 text-right tabular-nums">{fmt(p.byCode?.[c]?.opportunities ?? 0)}</td>)}</tr>
                <tr><td colSpan={set.length + 1} className="px-1 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Real-world (World Bank)</td></tr>
                {WORLD_INDICATORS.slice(2, 5).map((i) => (
                  <tr key={i.key} className="border-t border-border/50"><td className="px-1 py-1">{i.label}</td>{set.map((c) => { const v = p.indicators.byCountry[c]?.[i.key]; return <td key={c} className="px-1 py-1 text-right tabular-nums">{v ? `${v.value.toLocaleString("en", { maximumFractionDigits: i.digits })}` : "—"}</td>; })}</tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      <Section title={p.row ? `Sector distribution in ${p.row.name}` : "Sector distribution"}>
        <SectorBar layers={p.row ? p.row.layers : o.layerTotals} />
      </Section>

      <Section title="Knowledge gap explorer" note="Gaps measure this directory's coverage, compared with its overall mix of listings. They never mean a country lacks real institutions or research capacity, only that we list fewer so far.">
        {p.row ? (
          countryGaps.length ? (
            <ul className="space-y-1 text-xs">{countryGaps.map((g) => <li key={g.l.key}>Fewer <strong className="font-medium">{g.l.short.toLowerCase()}</strong> listed than our overall mix would suggest: {fmt(g.actual)} listed, about {fmt(Math.round(g.expected))} expected.</li>)}</ul>
          ) : <p className="text-xs text-muted-foreground">No layer stands out as under-covered for this country.</p>
        ) : (
          <>
            <label className="text-xs text-muted-foreground" htmlFor="gap-layer">Layer</label>
            <select id="gap-layer" value={gapLayer} onChange={(e) => setGapLayer(e.target.value)} className="ml-2 rounded-md border border-border bg-background px-2 py-1 text-xs">
              {MAP_LAYERS.map((l) => <option key={l.key} value={l.key}>{l.short}</option>)}
            </select>
            <ul className="mt-2">{globalGaps.length ? globalGaps.map((g) => <Bar key={g.r.code} label={g.r.name} value={g.actual} max={Math.max(g.expected, 1)} right={`${fmt(g.actual)} of ~${fmt(Math.round(g.expected))}`} onClick={() => p.onPick(g.r.code)} />) : <li className="text-xs text-muted-foreground">No clear gaps for this layer.</li>}</ul>
          </>
        )}
      </Section>

      <Section title="Coverage over time" note="Listings added to this directory each month. This shows how our coverage has grown, not changes in the real world.">
        {history.length === 0 ? <p className="text-xs text-muted-foreground">No history yet.</p> : (
          <div className="flex h-24 items-end gap-0.5" role="img" aria-label={`Listings added per month: ${history.map((h) => `${h.month} ${h.added}`).join(", ")}`}>
            {history.slice(-18).map((h) => (
              <div key={h.month} className="group relative flex-1">
                <div className="rounded-t bg-[var(--royal-500)]" style={{ height: `${Math.max(3, (h.added / histMax) * 88)}px` }} />
                <span className="pointer-events-none absolute -top-5 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded bg-foreground px-1 text-[10px] text-background group-hover:block">{h.month}: {fmt(h.added)}</span>
              </div>
            ))}
          </div>
        )}
      </Section>
    </>
  );
}

const SECTOR_COLOURS = ["oklch(0.55 0.2 295)", "oklch(0.72 0.14 80)", "oklch(0.62 0.13 200)", "oklch(0.6 0.16 340)", "oklch(0.65 0.14 150)", "oklch(0.5 0.12 260)", "oklch(0.7 0.12 30)", "oklch(0.58 0.1 110)", "oklch(0.75 0.1 310)", "oklch(0.48 0.14 20)", "oklch(0.66 0.08 230)", "oklch(0.8 0.08 95)"];

function SectorBar({ layers }: { layers: Record<string, number> }) {
  const total = Object.values(layers).reduce((a, b) => a + b, 0);
  if (!total) return <p className="text-xs text-muted-foreground">No listings yet.</p>;
  const parts = MAP_LAYERS.map((l, i) => ({ l, n: layers[l.key] ?? 0, c: SECTOR_COLOURS[i] })).filter((x) => x.n > 0);
  return (
    <>
      <div className="flex h-3 overflow-hidden rounded-full" role="img" aria-label={parts.map((x) => `${x.l.short} ${pct(x.n, total)}%`).join(", ")}>
        {parts.map((x) => <span key={x.l.key} style={{ width: `${(x.n / total) * 100}%`, background: x.c }} title={`${x.l.short}: ${fmt(x.n)}`} />)}
      </div>
      <ul className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
        {parts.map((x) => <li key={x.l.key} className="flex items-center gap-1.5"><span className="size-2 shrink-0 rounded-full" style={{ background: x.c }} /><span className="truncate">{x.l.short}</span><span className="ml-auto tabular-nums text-muted-foreground">{pct(x.n, total)}%</span></li>)}
      </ul>
    </>
  );
}

// ── Network ────────────────────────────────────────────────────────────────

const NETWORK_NOTE = "Relationships come from the Research Organization Registry (ROR): parent bodies, member units and related organisations, as ROR documents them. They are still being collected as our daily import refreshes each record.";

function NetworkTab(p: TabProps) {
  const o = p.overview;
  if (p.selection && p.selection !== "INTL") {
    const intel = p.intel;
    if (!intel) return null;
    const rc = intel.relationCounts;
    return (
      <>
        <div className="grid grid-cols-2 gap-2">
          <Stat label="Documented relationships" value={fmt(rc.total)} />
          <Stat label="With other countries" value={fmt(rc.international)} note="Between organisations we list" />
        </div>
        <Section title="Institutional affiliations">
          {Object.keys(rc.byType).length === 0 ? <p className="text-xs text-muted-foreground">None documented for this country yet.</p> : Object.entries(rc.byType).map(([t, n]) => <Bar key={t} label={RELATION_LABEL[t] ?? t} value={n} max={rc.total} />)}
        </Section>
        {intel.partnerCountries.length > 0 && (
          <Section title="International partnerships">
            {intel.partnerCountries.map((c) => <Bar key={c.code} label={c.name} value={c.n} max={intel.partnerCountries[0].n} onClick={() => p.onPick(c.code)} />)}
          </Section>
        )}
        {intel.relations.length > 0 && (
          <Section title="Relationships">
            <ul className="divide-y divide-border/60 text-xs">
              {intel.relations.slice(0, 25).map((r, i) => (
                <li key={i} className="py-1.5">
                  <Link href={`/directories/${r.from.collection}/${r.from.slug}`} className="font-medium hover:underline">{r.from.name}</Link>
                  <span className="text-muted-foreground"> · {(RELATION_LABEL[r.type] ?? r.type).toLowerCase()}: </span>
                  {r.to.collection && r.to.slug ? <Link href={`/directories/${r.to.collection}/${r.to.slug}`} className="hover:underline">{r.to.name}</Link> : <span>{r.to.name}</span>}
                  {r.to.country && r.to.country !== p.selection && <span className="text-muted-foreground"> ({r.to.country})</span>}
                </li>
              ))}
            </ul>
          </Section>
        )}
        <Section title="Research collaborations and funding relationships"><p className="text-xs text-muted-foreground">Not in the data yet. We will only add them from documented, openly licensed sources.</p></Section>
        <p className="mt-4 text-[11px] leading-snug text-muted-foreground">{NETWORK_NOTE}</p>
      </>
    );
  }
  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        <Stat label="Documented relationships" value={fmt(o.relationships.total)} />
        <Stat label="Between countries" value={fmt(o.relationships.international)} note="Both organisations listed here" />
      </div>
      <Section title="Strongest country links">
        {p.edges.length === 0 ? <p className="text-xs text-muted-foreground">No cross-border links between listed organisations{p.layers.length ? " in these layers" : ""} yet.</p> : p.edges.slice(0, 12).map((e) => (
          <Bar key={`${e.a}-${e.b}`} label={`${countryLabel(e.a, p.byCode)} ↔ ${countryLabel(e.b, p.byCode)}`} value={e.n} max={p.edges[0].n} onClick={() => p.onPick(e.a)} />
        ))}
      </Section>
      <p className="mt-4 text-[11px] leading-snug text-muted-foreground">{NETWORK_NOTE}</p>
    </>
  );
}

// ── Reports ────────────────────────────────────────────────────────────────

function ReportsTab(p: TabProps) {
  const [name, setName] = useState("");
  const [copied, setCopied] = useState(false);
  const code = p.selection && p.selection !== "INTL" ? p.selection : null;
  const set = [...new Set([...(code ? [code] : []), ...p.compare])].slice(0, 12);
  const qs = (extra: Record<string, string>) => { const u = new URLSearchParams(p.exportQuery); for (const [k, v] of Object.entries(extra)) u.set(k, v); return u.toString(); };

  const comparisonCsv = () => {
    const codes = set.length ? set : Object.entries(p.values).sort((a, b) => b[1] - a[1]).slice(0, 50).map(([c]) => c);
    const head = ["Country", "Continent", ...MAP_LAYERS.map((l) => l.short), "All layers", "Country-specific opportunities", "Last refreshed", ...WORLD_INDICATORS.map((i) => `${i.label} (${i.unit}, World Bank)`)];
    const rows = codes.map((c) => { const r = p.byCode?.[c]; const ind = p.indicators.byCountry[c] ?? {}; return [r?.name ?? c, r?.continent ?? "", ...MAP_LAYERS.map((l) => r?.layers[l.key] ?? 0), r?.total ?? 0, r?.opportunities ?? 0, r?.lastRefreshed?.slice(0, 10) ?? "", ...WORLD_INDICATORS.map((i) => ind[i.key]?.value ?? "")]; });
    const esc = (v: string | number) => { const s = String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const csv = "﻿" + [head, ...rows].map((r) => r.map(esc).join(",")).join("\r\n") + "\r\nListing counts measure this directory's coverage only. Indicators: World Bank, World Development Indicators, CC BY 4.0.\r\n";
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    a.download = `country-comparison-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(p.viewUrl); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { toast.error("Couldn't copy. Copy the address bar instead."); }
  };
  const btn = "flex w-full items-center gap-2 rounded-xl border border-border/70 px-3 py-2.5 text-left text-xs font-medium hover:border-primary/40 hover:bg-muted/40";
  return (
    <>
      <Section title="Download">
        <div className="space-y-2">
          {set.length > 0 && set.every((c) => !p.byCode?.[c]?.total) ? <p className="text-xs text-muted-foreground">No listings to download for {set.length === 1 ? countryLabel(set[0], p.byCode) : "these countries"} yet.</p> : set.length > 0 ? (
            <a href={`/api/directories/map/export?${qs({ countries: set.join(",") })}`} className={btn} data-testid="export-csv"><Download className="size-4" /> Listings for {set.length === 1 ? countryLabel(set[0], p.byCode) : `${set.length} countries`} (CSV)</a>
          ) : <p className="text-xs text-muted-foreground">Pick a country (or add some to compare) to download its listings.</p>}
          <button type="button" onClick={comparisonCsv} className={btn}><BarChart3 className="size-4" /> {set.length >= 2 ? "Comparison of these countries" : "Country summary, top 50"} (CSV)</button>
          {code && <a href={`/directories/map/report/${code}?${qs({})}`} target="_blank" rel="noopener" className={btn}><FileText className="size-4" /> Country report, ready to print or save as PDF</a>}
          {code && <button type="button" onClick={() => window.print()} className={btn}><Printer className="size-4" /> Print this view</button>}
        </div>
        <p className="mt-2 text-[11px] text-muted-foreground">Exports include each record&apos;s source and licence. Keep the licence when you reuse imported data.</p>
      </Section>

      {code && (
        <Section title="Alerts">
          <SaveSearchButton kind="DIR_SEARCH" query={`country=${code}`} className="h-9" />
          <p className="mt-1 text-[11px] text-muted-foreground">Get an email when new organisations in {countryLabel(code, p.byCode)} are listed.</p>
        </Section>
      )}

      <Section title="Saved map configurations" note="Saved in this browser. Syncing them to your account comes next.">
        <form onSubmit={(e) => { e.preventDefault(); p.onSaveView(name.trim() || "My map"); setName(""); toast.success("Map saved"); }} className="flex gap-2">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name this map" aria-label="Name this map" className="min-w-0 flex-1 rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs" />
          <button type="submit" className="inline-flex items-center gap-1 rounded-lg bg-primary px-2.5 py-1.5 text-xs font-medium text-primary-foreground"><Plus className="size-3.5" /> Save</button>
        </form>
        {p.savedViews.length > 0 && (
          <ul className="mt-2 divide-y divide-border/60 text-xs">
            {p.savedViews.map((v) => (
              <li key={v.url} className="flex items-center gap-2 py-1.5"><a href={v.url} className="min-w-0 flex-1 truncate font-medium hover:underline">{v.name}</a><button type="button" onClick={() => p.onRemoveView(v.url)} className="text-muted-foreground hover:text-foreground" aria-label={`Remove ${v.name}`}><X className="size-3.5" /></button></li>
            ))}
          </ul>
        )}
        <button type="button" onClick={copy} className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-[var(--royal-700)] hover:underline">{copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />} Copy a link to this view</button>
      </Section>

      <Section title="My watchlist" note="Countries you bookmark, saved in this browser.">
        {p.bookmarks.length === 0 ? <p className="text-xs text-muted-foreground">Use the bookmark button on any country to keep it here.</p> : (
          <ul className="flex flex-wrap gap-1.5">
            {p.bookmarks.map((c) => <li key={c} className="inline-flex items-center gap-1 rounded-full border border-border/70 pl-2.5 pr-1 py-0.5 text-xs"><button type="button" onClick={() => p.onPick(c)} className="hover:underline">{countryLabel(c, p.byCode)}</button><button type="button" onClick={() => p.onToggleBookmark(c)} className="rounded-full p-0.5 text-muted-foreground hover:text-foreground" aria-label={`Remove ${c}`}><X className="size-3" /></button></li>)}
          </ul>
        )}
      </Section>

      <Section title="About this data">
        <ul className="space-y-1 text-[11px] leading-snug text-muted-foreground">
          <li className="flex gap-1.5"><Building2 className="mt-0.5 size-3 shrink-0" /> Listing counts measure this directory&apos;s coverage, not real-world capacity.</li>
          <li className="flex gap-1.5"><Network className="mt-0.5 size-3 shrink-0" /> Relationships and coordinates: ROR, with locations from GeoNames (CC BY 4.0).</li>
          <li className="flex gap-1.5"><Globe2 className="mt-0.5 size-3 shrink-0" /> Indicators: World Bank (CC BY 4.0). Map outlines: Natural Earth (public domain).</li>
        </ul>
      </Section>
    </>
  );
}
