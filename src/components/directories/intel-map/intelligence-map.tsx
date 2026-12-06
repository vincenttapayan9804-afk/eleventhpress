"use client";

/**
 * Global Intelligence Map: the map takes most of the workspace, with layer
 * controls on the left and the intelligence panel on the right (a bottom
 * sheet on phones). The whole view lives in the address bar, so any view can
 * be shared or saved.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { geoCentroid } from "d3-geo";
import { ChevronDown, ChevronLeft, ChevronRight, Filter, Globe2, Landmark, Layers, Map as MapIcon, Network, Search, CircleDot, X } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { BUBBLE_METRICS, CONTINENTS, MAP_LAYERS, RESEARCH_LAYERS, edgesFor, regionOf, SMALL_COUNTRY_CENTRES, type BubbleMetric } from "@/lib/directories/map-layers";
import { SOURCE_LABEL } from "@/lib/directories/source-labels";
import type { WorldIndicators } from "@/lib/directories/world-indicators";
import type { CountryIntel, InternationalIntel, MapOverview } from "@/lib/directories/map-server";
import { MapStage, loadShapes, shade, type CityPoint, type HoverInfo, type MapMode, type Shape } from "./map-stage";
import { IntelSidebar, sumLayers, type Tab, TABS } from "./intel-sidebar";

const MODES: { key: MapMode; label: string; icon: typeof MapIcon }[] = [
  { key: "map", label: "Map", icon: MapIcon },
  { key: "globe", label: "Globe", icon: Globe2 },
  { key: "bubbles", label: "Bubbles", icon: CircleDot },
  { key: "network", label: "Network", icon: Network },
];

/** Quick lenses: each one is just a set of layers (plus a bubble metric for funding). */
const LENSES: { key: string; label: string; layers: string[]; metric?: BubbleMetric }[] = [
  { key: "institutional", label: "Institutional", layers: ["government", "ngos", "think-tanks", "associations"] },
  { key: "research", label: "Research", layers: ["research", "repositories", "infrastructure", "publishers"] },
  { key: "education", label: "Education", layers: ["universities"] },
  { key: "funding", label: "Funding", layers: ["investors", "ngos"], metric: "opportunities" },
  { key: "enterprise", label: "Enterprise", layers: ["technology"] },
  { key: "innovation", label: "Innovation", layers: ["innovation", "investors"] },
];

const SOURCES = ["ROR", "DOAJ", "OPENALEX", "RE3DATA", "OPENAIRE", "WIKIDATA", "CURATED"];

interface Filters { source: string | null; premium: boolean; verification: string | null; fresh: number | null }
interface State { mode: MapMode; layers: string[]; sel: string | null; continent: string | null; metric: BubbleMetric; tab: Tab; compare: string[]; filters: Filters }

function parseState(sp: Record<string, string | undefined>): State {
  const layerKeys = new Set(MAP_LAYERS.map((l) => l.key));
  let layers = (sp.layers ?? "").split(",").filter((k) => layerKeys.has(k));
  if (!layers.length && sp.dir) layers = MAP_LAYERS.filter((l) => l.match.some((m) => m.collection === sp.dir)).map((l) => l.key);
  const sel = sp.country === "INTL" ? "INTL" : /^[A-Z]{2}$/.test(sp.country ?? "") ? sp.country! : null;
  return {
    mode: MODES.some((m) => m.key === sp.mode) ? (sp.mode as MapMode) : "map",
    layers,
    sel,
    continent: CONTINENTS.includes(sp.continent as (typeof CONTINENTS)[number]) ? sp.continent! : null,
    metric: BUBBLE_METRICS.some((m) => m.key === sp.metric) ? (sp.metric as BubbleMetric) : "listings",
    tab: TABS.some((t) => t.key === sp.tab) ? (sp.tab as Tab) : "overview",
    compare: (sp.compare ?? "").split(",").filter((c) => /^[A-Z]{2}$/.test(c)).slice(0, 5),
    filters: {
      source: SOURCES.includes(sp.source ?? "") ? sp.source! : null,
      premium: sp.premium === "1",
      verification: ["VERIFIED", "SOURCE_LISTED", "COMMUNITY"].includes(sp.verification ?? "") ? sp.verification! : null,
      fresh: [30, 90, 365].includes(Number(sp.fresh)) ? Number(sp.fresh) : null,
    },
  };
}

function filterQuery(f: Filters): string {
  const u = new URLSearchParams();
  if (f.source) u.set("source", f.source);
  if (f.premium) u.set("premium", "1");
  if (f.verification) u.set("verification", f.verification);
  if (f.fresh) u.set("fresh", String(f.fresh));
  return u.toString();
}

function stateQuery(s: State): string {
  const u = new URLSearchParams(filterQuery(s.filters));
  if (s.mode !== "map") u.set("mode", s.mode);
  if (s.layers.length) u.set("layers", s.layers.join(","));
  if (s.sel) u.set("country", s.sel);
  if (s.continent) u.set("continent", s.continent);
  if (s.mode === "bubbles" && s.metric !== "listings") u.set("metric", s.metric);
  if (s.tab !== "overview") u.set("tab", s.tab);
  if (s.compare.length) u.set("compare", s.compare.join(","));
  const q = u.toString();
  return q ? `?${q}` : "";
}

function useLocal<T>(key: string, init: T): [T, (v: T) => void] {
  const [v, setV] = useState<T>(init);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time restore from browser storage after hydration
    try { const raw = localStorage.getItem(key); if (raw) setV(JSON.parse(raw) as T); } catch { /* storage unavailable */ }
  }, [key]);
  const set = useCallback((nv: T) => { setV(nv); try { localStorage.setItem(key, JSON.stringify(nv)); } catch { /* storage unavailable */ } }, [key]);
  return [v, set];
}

export function IntelligenceMap({ initial, indicators, searchParams }: { initial: MapOverview; indicators: WorldIndicators; searchParams: Record<string, string | undefined> }) {
  const [s, setS] = useState<State>(() => parseState(searchParams));
  const up = (patch: Partial<State>) => setS((prev) => ({ ...prev, ...patch }));
  const [overview, setOverview] = useState(initial);
  const [shapes, setShapes] = useState<Shape[] | null>(null);
  const [intel, setIntel] = useState<CountryIntel | null>(null);
  const [intelLoading, setIntelLoading] = useState(false);
  const [intl, setIntl] = useState<InternationalIntel | null>(null);
  const [points, setPoints] = useState<CityPoint[] | null>(null);
  const [hover, setHover] = useState<HoverInfo | null>(null);
  const [panelOpen, setPanelOpen] = useState(true);
  const [controlsOpen, setControlsOpen] = useState(true);
  // A shared link to a country opens its profile straight away on phones too.
  const [sheet, setSheet] = useState<"peek" | "open">(() => (s.sel ? "open" : "peek"));
  const [reduced, setReduced] = useState(false);
  const [bookmarks, setBookmarks] = useLocal<string[]>("gim:watchlist", []);
  const [views, setViews] = useLocal<{ name: string; url: string }[]>("gim:views", []);
  const [viewUrl, setViewUrl] = useState("");
  const firstFilters = useRef(true);

  useEffect(() => { loadShapes().then(setShapes).catch(() => setShapes([])); }, []);
  useEffect(() => {
    const m = window.matchMedia("(prefers-reduced-motion: reduce)");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read the reduced-motion setting after hydration
    setReduced(m.matches);
    const on = () => setReduced(m.matches);
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);

  // Keep the address bar in step with the view.
  useEffect(() => {
    const url = `${window.location.pathname}${stateQuery(s)}`;
    window.history.replaceState(window.history.state, "", url);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the shareable link needs the browser address
    setViewUrl(`${window.location.origin}${url}`);
  }, [s]);

  const fq = filterQuery(s.filters);
  const layerQ = s.layers.join(",");

  useEffect(() => {
    if (firstFilters.current) { firstFilters.current = false; if (!fq) return; }
    const ac = new AbortController();
    fetch(`/api/directories/map${fq ? `?${fq}` : ""}`, { signal: ac.signal }).then((r) => r.json()).then(setOverview).catch(() => {});
    return () => ac.abort();
  }, [fq]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- clear the profile when no country is picked
    if (!s.sel || s.sel === "INTL") { setIntel(null); return; }
    const ac = new AbortController();
    setIntelLoading(true);
    const q = new URLSearchParams(fq);
    if (layerQ) q.set("layers", layerQ);
    fetch(`/api/directories/map/country/${s.sel}?${q}`, { signal: ac.signal })
      .then((r) => r.json())
      .then((d: CountryIntel) => { setIntel(d); setIntelLoading(false); })
      .catch(() => { if (!ac.signal.aborted) setIntelLoading(false); });
    return () => ac.abort();
  }, [s.sel, layerQ, fq]);

  useEffect(() => {
    if (s.sel !== "INTL") return;
    const ac = new AbortController();
    fetch(`/api/directories/map/international${fq ? `?${fq}` : ""}`, { signal: ac.signal }).then((r) => r.json()).then(setIntl).catch(() => {});
    return () => ac.abort();
  }, [s.sel, fq]);

  const cityMode = s.mode === "bubbles" && s.metric === "cities";
  useEffect(() => {
    if (!cityMode) return;
    const ac = new AbortController();
    const q = new URLSearchParams(fq);
    if (layerQ) q.set("layers", layerQ);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- clear old points before loading new ones
    setPoints(null);
    fetch(`/api/directories/map/points?${q}`, { signal: ac.signal }).then((r) => r.json()).then((d: { points: CityPoint[] }) => setPoints(d.points)).catch(() => {});
    return () => ac.abort();
  }, [cityMode, layerQ, fq]);

  // What the map colours: listings in the chosen layers, or the bubble metric.
  const values = useMemo(() => {
    const out: Record<string, number> = {};
    for (const r of overview.countries) {
      if (s.continent && r.continent !== s.continent) continue;
      let n: number;
      if (s.mode === "bubbles" && s.metric === "opportunities") n = r.opportunities;
      else if (s.mode === "bubbles" && s.metric === "research") n = RESEARCH_LAYERS.reduce((t, k) => t + (r.layers[k] ?? 0), 0);
      else n = sumLayers(r, s.layers);
      if (n > 0) out[r.code] = n;
    }
    return out;
  }, [overview, s.layers, s.mode, s.metric, s.continent]);
  const listingValues = useMemo(() => {
    const out: Record<string, number> = {};
    for (const r of overview.countries) { if (s.continent && r.continent !== s.continent) continue; const n = sumLayers(r, s.layers); if (n > 0) out[r.code] = n; }
    return out;
  }, [overview, s.layers, s.continent]);

  // Network lines for the chosen layers (the sidebar's Network tab uses the same ones).
  const edges = useMemo(() => edgesFor(overview.edges, s.layers), [overview.edges, s.layers]);

  const centres = useMemo(() => {
    const m: Record<string, [number, number]> = { ...SMALL_COUNTRY_CENTRES };
    for (const f of shapes ?? []) if (f.id) m[f.id] = geoCentroid(f) as [number, number];
    return m;
  }, [shapes]);
  const stageRef = useRef<HTMLDivElement>(null);
  const byCode = useMemo(() => Object.fromEntries(overview.countries.map((c) => [c.code, c])), [overview]);
  const nameOf = useCallback((c: string) => byCode[c]?.name ?? (() => { try { return new Intl.DisplayNames(["en"], { type: "region" }).of(c) ?? c; } catch { return c; } })(), [byCode]);

  const pick = (code: string | null) => {
    up({ sel: code && code === s.sel ? s.sel : code, tab: code === s.sel ? s.tab : code ? s.tab : "overview" });
    if (code) { setPanelOpen(true); setSheet("open"); }
  };
  const toggleLayer = (k: string) => up({ layers: s.layers.includes(k) ? s.layers.filter((x) => x !== k) : [...s.layers, k] });
  const toggleCompare = (c: string) => up({ compare: s.compare.includes(c) ? s.compare.filter((x) => x !== c) : [...s.compare, c].slice(-5) });
  const toggleBookmark = (c: string) => setBookmarks(bookmarks.includes(c) ? bookmarks.filter((x) => x !== c) : [...bookmarks, c]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && s.sel && !(e.target as HTMLElement)?.closest?.("input,select,textarea,[role=dialog]")) up({ sel: null }); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const maxV = Math.max(1, ...Object.values(values));
  const metricLabel = s.mode === "bubbles" ? BUBBLE_METRICS.find((m) => m.key === s.metric)!.label : s.layers.length ? "Listings in the selected layers" : "Listings, all layers";
  const scope = s.sel === "INTL" ? "International bodies" : s.sel ? nameOf(s.sel) : s.continent ?? "Global";

  const controls = (
    <ControlsPanel s={s} up={up} overview={overview} toggleLayer={toggleLayer} />
  );

  const sidebar = (
    <IntelSidebar
      overview={overview} edges={edges} continent={s.continent} selection={s.sel} layers={s.layers} values={listingValues} intel={intel} intelLoading={intelLoading} intl={intl} indicators={indicators}
      compare={s.compare} bookmarks={bookmarks} savedViews={views} tab={s.tab} exportQuery={new URLSearchParams({ ...Object.fromEntries(new URLSearchParams(fq)), ...(layerQ ? { layers: layerQ } : {}) }).toString()}
      onTab={(t) => up({ tab: t })} onPick={pick} onToggleCompare={toggleCompare} onToggleBookmark={toggleBookmark}
      onSaveView={(name) => setViews([{ name, url: `${window.location.pathname}${stateQuery(s)}` }, ...views.filter((v) => v.url !== `${window.location.pathname}${stateQuery(s)}`)].slice(0, 20))}
      onRemoveView={(url) => setViews(views.filter((v) => v.url !== url))}
      viewUrl={viewUrl}
    />
  );

  return (
    <div className="relative flex h-[calc(100dvh-4rem)] min-h-[560px] w-full overflow-hidden bg-background" data-testid="intel-map">
      <style>{`.gim-country{transition:fill .45s ease,opacity .3s ease,filter .2s ease}.gim-country:hover{filter:brightness(1.35)}.gim-bubble{transition:r .4s ease}@media (prefers-reduced-motion:reduce){.gim-country,.gim-bubble{transition:none}}`}</style>

      {/* ── Stage: the map workspace ── */}
      <div ref={stageRef} className="relative min-w-0 flex-1 bg-[oklch(0.16_0.045_290)] text-white">
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_60%_at_20%_0%,oklch(0.42_0.16_296/0.35),transparent_65%),radial-gradient(40%_50%_at_100%_100%,oklch(0.78_0.12_80/0.08),transparent_60%)]" />

        {/* On phones the map shrinks into the space above the open profile, so the picked country stays in view. */}
        <div className={`absolute inset-x-0 top-0 pt-[140px] transition-[padding,bottom] sm:pt-[104px] duration-300 lg:bottom-0 lg:pt-16 lg:pb-12 ${sheet === "open" ? "bottom-[64%] pb-2 max-lg:[&_[role=group]]:hidden" : "bottom-0 pb-14"} ${controlsOpen ? "lg:pl-[17.5rem]" : ""}`}>
          <MapStage
            shapes={shapes} mode={s.mode} values={values} selected={s.sel && s.sel !== "INTL" ? s.sel : null} continent={s.continent} compare={s.compare}
            edges={edges} points={points} bubbleSource={cityMode ? "cities" : "countries"} centres={{}} reducedMotion={reduced}
            onPick={(c) => pick(c)} onPickCity={(p) => { pick(p.country); }} onHover={setHover}
          />
        </div>

        {/* Nothing to draw yet: say so instead of showing a bare map. */}
        {((s.mode === "network" && edges.length === 0) || (cityMode && points !== null && points.length === 0)) && (
          <div className={`pointer-events-none absolute inset-x-0 top-1/2 z-10 flex -translate-y-1/2 justify-center px-6 ${controlsOpen ? "lg:pl-[17.5rem]" : ""}`} data-testid="stage-empty">
            <p className="max-w-sm rounded-xl border border-white/15 bg-black/45 px-4 py-3 text-center text-xs leading-relaxed text-white/80 backdrop-blur">
              {s.mode === "network"
                ? "No cross-border relationships between listed organisations yet. They are collected from ROR as our daily import refreshes each record, so lines will appear over the coming days."
                : "No organisations with map coordinates in this selection yet. Coordinates come from ROR and fill in as our daily import refreshes each record."}
            </p>
          </div>
        )}

        {/* Top bar */}
        <div className="absolute inset-x-0 top-0 z-10 flex flex-wrap items-center gap-2 px-3 pt-3 lg:flex-nowrap lg:px-4">
          <div className="mr-auto min-w-0">
            <h1 className="font-display text-lg leading-tight tracking-tight sm:text-xl">Global Intelligence Map</h1>
            <p className="truncate text-[11px] text-white/60"><span className="text-white/85">{scope}</span> · {s.layers.length ? `${s.layers.length} layer${s.layers.length > 1 ? "s" : ""}` : "All layers"} · Refreshed daily from open registries</p>
          </div>
          <div role="radiogroup" aria-label="View" className="order-3 flex w-full rounded-xl border border-white/15 bg-white/5 p-0.5 backdrop-blur lg:order-none lg:w-auto">
            {MODES.map((m) => (
              <button key={m.key} type="button" role="radio" aria-checked={s.mode === m.key} onClick={() => up({ mode: m.key })} data-testid={`mode-${m.key}`}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition lg:flex-none ${s.mode === m.key ? "bg-white text-[oklch(0.24_0.10_292)]" : "text-white/75 hover:text-white"}`}>
                <m.icon className="size-3.5" aria-hidden /> {m.label}
              </button>
            ))}
          </div>
          <CountrySearch overview={overview} centres={centres} nameOf={nameOf} onPick={pick} onContinent={(c) => up({ continent: c })} />
          <Sheet>
            <SheetTrigger asChild>
              <button type="button" className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-white/85 backdrop-blur lg:hidden"><Filter className="size-3.5" /> Layers{s.layers.length ? ` (${s.layers.length})` : ""}</button>
            </SheetTrigger>
            <SheetContent side="left" className="w-full overflow-y-auto sm:max-w-sm">
              <SheetHeader><SheetTitle>Layers and filters</SheetTitle><SheetDescription>The map updates as you choose.</SheetDescription></SheetHeader>
              <div className="px-4 pb-8">{controls}</div>
            </SheetContent>
          </Sheet>
        </div>

        {/* Left controls (desktop) */}
        <div className="absolute left-4 top-20 z-10 hidden max-h-[calc(100%-9rem)] w-64 flex-col overflow-hidden rounded-2xl border border-white/12 bg-[oklch(0.2_0.05_290/0.82)] text-white shadow-2xl shadow-black/30 backdrop-blur-md lg:flex">
          <button type="button" onClick={() => setControlsOpen((v) => !v)} aria-expanded={controlsOpen} className="flex items-center gap-2 px-3.5 py-2.5 text-xs font-semibold">
            <Layers className="size-3.5" /> Layers and filters <ChevronDown className={`ml-auto size-3.5 transition ${controlsOpen ? "rotate-180" : ""}`} />
          </button>
          {controlsOpen && <div className="dark min-h-0 overflow-y-auto border-t border-white/10 px-3.5 pb-3.5 pt-2 text-foreground">{controls}</div>}
        </div>

        {/* Legend and international bodies */}
        <div className="absolute bottom-[4.25rem] left-3 z-10 flex max-w-[calc(100%-5rem)] flex-wrap items-end gap-2 lg:bottom-3 lg:left-4">
          <button type="button" onClick={() => pick("INTL")} aria-pressed={s.sel === "INTL"} data-testid="intl-chip"
            className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium backdrop-blur transition ${s.sel === "INTL" ? "border-[var(--gold-300)] bg-[var(--gold-300)] text-[oklch(0.24_0.10_292)]" : "border-white/15 bg-black/30 text-white/85 hover:border-white/35"}`}>
            <Landmark className="size-3.5" /> International bodies <span className="tabular-nums opacity-75">{overview.international.toLocaleString("en")}</span>
          </button>
          <div className="hidden rounded-xl border border-white/12 bg-black/30 px-3 py-2 text-[11px] text-white/70 backdrop-blur sm:block">
            {s.mode === "network" ? (
              <span>Gold lines: documented relationships between organisations in different countries (ROR). Thicker means more.</span>
            ) : s.mode === "bubbles" ? (
              <span>{BUBBLE_METRICS.find((m) => m.key === s.metric)!.note}{cityMode ? " Click a cluster to zoom in." : ""}</span>
            ) : (
              <span className="flex items-center gap-2">
                <span>{metricLabel}</span>
                <span>1</span>
                <span className="h-2 w-28 rounded-full" style={{ background: `linear-gradient(90deg, ${[0.05, 0.25, 0.5, 0.75, 1].map((t) => shade(t)).join(",")})` }} aria-hidden />
                <span className="tabular-nums">{maxV.toLocaleString("en")}</span>
              </span>
            )}
          </div>
        </div>

        {/* Tooltip */}
        {hover && (
          <div className="pointer-events-none absolute z-20 max-w-[240px] rounded-xl border border-white/15 bg-[oklch(0.14_0.04_290/0.95)] px-3 py-2 text-xs text-white shadow-xl"
            style={{ left: hover.x > (stageRef.current?.clientWidth ?? 1000) - 260 ? hover.x - 250 : hover.x + 14, top: hover.y + 14 + (typeof window === "undefined" || window.innerWidth >= 1024 ? 64 : window.innerWidth >= 640 ? 104 : 140) }}>
            <Tip hover={hover} byCode={byCode} nameOf={nameOf} values={values} metricLabel={metricLabel} />
          </div>
        )}
      </div>

      {/* ── Right intelligence panel (desktop) ── */}
      <aside className={`relative hidden border-l border-border/70 bg-background transition-[width] duration-300 lg:block ${panelOpen ? "w-[30%] min-w-[360px] max-w-[460px]" : "w-0"}`} aria-label="Intelligence panel">
        <button type="button" onClick={() => setPanelOpen((v) => !v)} aria-expanded={panelOpen} className="absolute -left-8 top-1/2 z-20 -translate-y-1/2 rounded-l-lg border border-r-0 border-white/15 bg-[oklch(0.2_0.05_290/0.9)] px-1.5 py-3 text-white/80 hover:text-white" title={panelOpen ? "Hide the panel" : "Show the panel"}>
          {panelOpen ? <ChevronRight className="size-4" /> : <ChevronLeft className="size-4" />}<span className="sr-only">{panelOpen ? "Hide" : "Show"} the intelligence panel</span>
        </button>
        {panelOpen && <div className="h-full overflow-hidden">{sidebar}</div>}
      </aside>

      {/* ── Bottom sheet (phones and tablets) ── */}
      <div className={`absolute inset-x-0 bottom-0 z-30 flex flex-col rounded-t-2xl border-t border-border bg-background shadow-[0_-12px_40px_-12px_rgba(0,0,0,0.5)] transition-[height] duration-300 lg:hidden ${sheet === "open" ? "h-[64%]" : "h-14"}`} data-testid="intel-sheet">
        <button type="button" onClick={() => setSheet(sheet === "open" ? "peek" : "open")} aria-expanded={sheet === "open"} className="flex shrink-0 flex-col items-center gap-1 px-4 pb-2 pt-2">
          <span className="h-1 w-10 rounded-full bg-muted-foreground/40" aria-hidden />
          {sheet === "open" ? <span className="sr-only">Close the profile</span> : (
            <span className="flex w-full items-center justify-between text-sm font-medium">
              <span className="truncate">{scope}</span>
              <span className="text-xs text-muted-foreground">Open profile</span>
            </span>
          )}
        </button>
        {sheet === "open" && <div className="min-h-0 flex-1">{sidebar}</div>}
      </div>
    </div>
  );
}

function Tip({ hover, byCode, nameOf, values, metricLabel }: { hover: HoverInfo; byCode: Record<string, MapOverview["countries"][number]>; nameOf: (c: string) => string; values: Record<string, number>; metricLabel: string }) {
  if (hover.kind === "edge") {
    const [a, b] = hover.label.split(" ↔ ");
    return <><p className="font-medium">{nameOf(a)} ↔ {nameOf(b)}</p><p className="text-white/70">{hover.n} documented relationship{hover.n === 1 ? "" : "s"}</p></>;
  }
  if (hover.kind === "city" || hover.kind === "cluster") {
    return <><p className="font-medium">{hover.label}{hover.code ? `, ${nameOf(hover.code)}` : ""}</p><p className="text-white/70">{hover.n?.toLocaleString("en")} organisations with coordinates</p>{hover.extra && <p className="mt-0.5 text-white/55">{hover.extra}…</p>}</>;
  }
  const code = hover.code!;
  const r = byCode[code];
  const n = values[code] ?? 0;
  const top = r ? Object.entries(r.layers).sort((a, b) => b[1] - a[1]).slice(0, 3) : [];
  return (
    <>
      <p className="font-medium">{nameOf(code)}</p>
      <p className="text-white/75"><span className="tabular-nums text-white">{n.toLocaleString("en")}</span> · {metricLabel.toLowerCase()}</p>
      {top.length > 0 && (
        <ul className="mt-1.5 space-y-0.5">
          {top.map(([k, v]) => <li key={k} className="flex justify-between gap-3 text-white/65"><span>{MAP_LAYERS.find((l) => l.key === k)?.short}</span><span className="tabular-nums">{v.toLocaleString("en")}</span></li>)}
        </ul>
      )}
      {r?.lastRefreshed && <p className="mt-1.5 text-[10px] text-white/50">Refreshed {new Date(r.lastRefreshed).toLocaleDateString("en-GB", { day: "numeric", month: "short" })} · click for the full profile</p>}
      {!r && <p className="mt-1 text-[10px] text-white/50">No listings here yet</p>}
    </>
  );
}

function ControlsPanel({ s, up, overview, toggleLayer }: { s: State; up: (p: Partial<State>) => void; overview: MapOverview; toggleLayer: (k: string) => void }) {
  const [more, setMore] = useState(Boolean(s.filters.source || s.filters.premium || s.filters.verification || s.filters.fresh));
  const label = "text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground";
  const setF = (patch: Partial<Filters>) => up({ filters: { ...s.filters, ...patch } });
  const activeLens = LENSES.find((l) => l.layers.length === s.layers.length && l.layers.every((k) => s.layers.includes(k)));
  return (
    <div className="space-y-4 text-sm">
      <div>
        <p className={label}>Explore by lens</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {LENSES.map((l) => (
            <button key={l.key} type="button" aria-pressed={activeLens?.key === l.key}
              onClick={() => activeLens?.key === l.key ? up({ layers: [], ...(l.metric ? { metric: "listings" as BubbleMetric } : {}) }) : up({ layers: l.layers, ...(l.metric ? { metric: l.metric, mode: "bubbles" as MapMode } : s.metric === "opportunities" ? { metric: "listings" as BubbleMetric } : {}) })}
              className={`rounded-full border px-2.5 py-1 text-xs transition ${activeLens?.key === l.key ? "border-primary bg-primary text-primary-foreground" : "border-border hover:border-primary/50"}`}>
              {l.label}
            </button>
          ))}
        </div>
      </div>

      <fieldset>
        <legend className={label}>Map layers</legend>
        <label className="mt-2 flex cursor-pointer items-center gap-2 text-xs">
          <input type="checkbox" checked={s.layers.length === 0} onChange={() => up({ layers: [] })} className="size-3.5 accent-[var(--royal-500)]" />
          <span className="flex-1 font-medium">All organisations and institutions</span>
          <span className="tabular-nums text-muted-foreground">{overview.total.toLocaleString("en")}</span>
        </label>
        <ul className="mt-1 space-y-0.5">
          {MAP_LAYERS.map((l) => (
            <li key={l.key}>
              <label className="flex cursor-pointer items-center gap-2 rounded-md px-0.5 py-0.5 text-xs hover:bg-muted/40">
                <input type="checkbox" checked={s.layers.includes(l.key)} onChange={() => toggleLayer(l.key)} className="size-3.5 accent-[var(--royal-500)]" data-testid={`layer-${l.key}`} />
                <span className="flex-1">{l.label}</span>
                <span className="tabular-nums text-muted-foreground">{(overview.layerTotals[l.key] ?? 0).toLocaleString("en")}</span>
              </label>
            </li>
          ))}
        </ul>
        <p className="mt-1.5 text-[11px] leading-snug text-muted-foreground">Funding and scholarships: use the Bubbles view with “Country-specific opportunities”.</p>
      </fieldset>

      <div>
        <label htmlFor="gim-continent" className={label}>Continent</label>
        <select id="gim-continent" value={s.continent ?? ""} onChange={(e) => up({ continent: e.target.value || null })} className="mt-2 w-full rounded-lg border border-border bg-background px-2 py-1.5 text-xs">
          <option value="">The whole world</option>
          {CONTINENTS.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      {s.mode === "bubbles" && (
        <fieldset>
          <legend className={label}>Bubble size</legend>
          <div className="mt-2 space-y-1">
            {BUBBLE_METRICS.map((m) => (
              <label key={m.key} className="flex cursor-pointer items-start gap-2 text-xs">
                <input type="radio" name="gim-metric" checked={s.metric === m.key} onChange={() => up({ metric: m.key })} className="mt-0.5 size-3.5 accent-[var(--royal-500)]" />
                <span>{m.label}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <div>
        <button type="button" onClick={() => setMore((v) => !v)} aria-expanded={more} className={`${label} flex w-full items-center gap-1`}>More filters <ChevronDown className={`ml-auto size-3.5 transition ${more ? "rotate-180" : ""}`} /></button>
        {more && (
          <div className="mt-2 space-y-2.5 text-xs">
            <label className="block">Data source
              <select value={s.filters.source ?? ""} onChange={(e) => setF({ source: e.target.value || null })} className="mt-1 w-full rounded-lg border border-border bg-background px-2 py-1.5">
                <option value="">Any source</option>
                {SOURCES.map((k) => <option key={k} value={k}>{k === "CURATED" ? "Curated by hand" : SOURCE_LABEL[k] ?? k}</option>)}
              </select>
            </label>
            <label className="block">Verification status
              <select value={s.filters.verification ?? ""} onChange={(e) => setF({ verification: e.target.value || null })} className="mt-1 w-full rounded-lg border border-border bg-background px-2 py-1.5">
                <option value="">Any status</option>
                <option value="VERIFIED">Officially verified</option>
                <option value="SOURCE_LISTED">Source-listed</option>
                <option value="COMMUNITY">Community-submitted</option>
              </select>
            </label>
            <label className="block">Last refreshed from source
              <select value={s.filters.fresh ?? ""} onChange={(e) => setF({ fresh: e.target.value ? Number(e.target.value) : null })} className="mt-1 w-full rounded-lg border border-border bg-background px-2 py-1.5">
                <option value="">Any time</option>
                <option value="30">In the last 30 days</option>
                <option value="90">In the last 90 days</option>
                <option value="365">In the last year</option>
              </select>
            </label>
            <label className="flex cursor-pointer items-start gap-2">
              <input type="checkbox" checked={s.filters.premium} onChange={() => setF({ premium: !s.filters.premium })} className="mt-0.5 size-3.5 accent-[var(--royal-500)]" />
              <span>Has registry details <span className="block text-[11px] text-muted-foreground">Such as access policies, fees or disciplines.</span></span>
            </label>
            <p className="text-[11px] text-muted-foreground">Every listing links to the organisation&apos;s official website.</p>
          </div>
        )}
      </div>
    </div>
  );
}

/** Search by country, continent or coordinates ("14.6, 121.0"). */
function CountrySearch({ overview, centres, nameOf, onPick, onContinent }: { overview: MapOverview; centres: Record<string, [number, number]>; nameOf: (c: string) => string; onPick: (c: string | null) => void; onContinent: (c: string | null) => void }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const results = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return [];
    const coords = t.match(/^(-?\d+(?:\.\d+)?)\s*[, ]\s*(-?\d+(?:\.\d+)?)$/);
    if (coords) {
      const lat = Number(coords[1]), lng = Number(coords[2]);
      if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
        // Nearest country centre with listings: a simple, honest "what's around here".
        const near = overview.countries
          .map((c) => { const ctr = centres[c.code]; return { c, d: ctr ? Math.hypot(ctr[0] - lng, ctr[1] - lat) : Infinity }; })
          .filter((x) => x.d < Infinity).sort((a, b) => a.d - b.d).slice(0, 3);
        return [{ kind: "coords" as const, label: `Near ${lat}, ${lng}`, code: null }, ...near.map((x) => ({ kind: "country" as const, label: x.c.name, code: x.c.code }))];
      }
    }
    const cont = CONTINENTS.filter((c) => c.toLowerCase().startsWith(t)).map((c) => ({ kind: "continent" as const, label: c, code: c }));
    const intl = "international bodies".includes(t) || t.startsWith("intl") ? [{ kind: "intl" as const, label: "International bodies", code: "INTL" }] : [];
    const countries = overview.countries
      .filter((c) => c.name.toLowerCase().includes(t) || c.code.toLowerCase() === t || (regionOf(c.code)?.subregion ?? "").toLowerCase().includes(t))
      .sort((a, b) => Number(!a.name.toLowerCase().startsWith(t)) - Number(!b.name.toLowerCase().startsWith(t)) || b.total - a.total)
      .slice(0, 7)
      .map((c) => ({ kind: "country" as const, label: c.name, code: c.code }));
    return [...cont, ...intl, ...countries];
  }, [q, overview, centres]);
  const choose = (r: (typeof results)[number] | undefined) => {
    if (!r || r.kind === "coords") return;
    if (r.kind === "continent") { onContinent(r.code); onPick(null); }
    else onPick(r.code);
    setQ(""); setOpen(false);
  };
  return (
    <div className="relative order-2 min-w-0 flex-1 sm:flex-none lg:order-none">
      <label className="flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3 py-2 backdrop-blur focus-within:border-[var(--gold-300)] sm:w-64">
        <Search className="size-3.5 shrink-0 text-white/60" aria-hidden />
        <span className="sr-only">Search the map</span>
        <input
          value={q}
          onChange={(e) => { setQ(e.target.value); setOpen(true); setActive(0); }}
          onFocus={() => { if (closeTimer.current) clearTimeout(closeTimer.current); setOpen(true); }}
          onBlur={() => { closeTimer.current = setTimeout(() => setOpen(false), 150); }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(results.length - 1, a + 1)); }
            if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
            if (e.key === "Enter") { e.preventDefault(); choose(results[active]?.kind === "coords" ? results[active + 1] : results[active]); }
            // Escape clears the box first; pressed again on an empty box, it goes back to the world view.
            if (e.key === "Escape") { if (q) { setQ(""); setOpen(false); } else { e.currentTarget.blur(); onPick(null); } }
          }}
          role="combobox" aria-expanded={open && results.length > 0} aria-controls="gim-search-list" aria-autocomplete="list"
          placeholder="Country, continent or coordinates"
          className="w-full min-w-0 bg-transparent text-xs text-white outline-none placeholder:text-white/50 focus:outline-none focus-visible:outline-none! focus-visible:ring-0"
          data-testid="map-search"
        />
        {q && <button type="button" onClick={() => setQ("")} aria-label="Clear search" className="text-white/60 hover:text-white"><X className="size-3.5" /></button>}
      </label>
      {open && results.length > 0 && (
        <ul id="gim-search-list" role="listbox" className="absolute right-0 top-full z-30 mt-1 w-full min-w-[240px] overflow-hidden rounded-xl border border-border bg-popover py-1 text-sm text-popover-foreground shadow-xl">
          {results.map((r, i) => (
            <li key={`${r.kind}-${r.label}`} role="option" aria-selected={i === active}>
              {r.kind === "coords" ? <p className="px-3 py-1.5 text-[11px] text-muted-foreground">{r.label}: nearest countries with listings</p> : (
                <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => choose(r)} className={`flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left text-xs ${i === active ? "bg-muted" : "hover:bg-muted/60"}`}>
                  <span>{r.label}</span><span className="text-[10px] text-muted-foreground">{r.kind === "continent" ? "Continent" : r.kind === "intl" ? "No single country" : nameOf(r.code!) === r.label ? regionOf(r.code!)?.subregion ?? "" : ""}</span>
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
