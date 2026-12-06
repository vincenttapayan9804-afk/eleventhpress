"use client";

/**
 * The drawing surface of the Global Intelligence Map: one of four views
 * (choropleth map, 3D globe, bubbles, network), always on a dark stage.
 * Only one view is drawn at a time.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { geoCentroid, geoEqualEarth, geoGraticule10, geoOrthographic, geoPath, type GeoProjection } from "d3-geo";
import { feature } from "topojson-client";
import type { Feature, FeatureCollection, Geometry } from "geojson";
import type { Topology, GeometryCollection } from "topojson-specification";
import { Loader2, Minus, Plus, RotateCcw } from "lucide-react";
import { SMALL_COUNTRY_CENTRES, regionOf } from "@/lib/directories/map-layers";

export type MapMode = "map" | "globe" | "bubbles" | "network";
export type Shape = Feature<Geometry, { name: string }> & { id?: string };
export interface CityPoint { country: string; city: string; lat: number; lng: number; n: number }
export interface HoverInfo { kind: "country" | "city" | "cluster" | "edge"; code?: string; label: string; x: number; y: number; n?: number; extra?: string }

let shapesPromise: Promise<Shape[]> | null = null;
export function loadShapes(): Promise<Shape[]> {
  shapesPromise ??= fetch("/maps/countries-110m.json")
    .then((r) => r.json())
    .then((t: Topology<{ countries: GeometryCollection<{ name: string }> }>) => (feature(t, t.objects.countries) as unknown as FeatureCollection<Geometry, { name: string }>).features as Shape[]);
  return shapesPromise;
}

/** Viewing frames [[west, south], [east, north]] for each continent. */
const CONTINENT_BOX: Record<string, [[number, number], [number, number]]> = {
  Europe: [[-25, 34], [45, 71]],
  Africa: [[-19, -36], [52, 38]],
  Asia: [[26, -11], [146, 55]],
  Americas: [[-168, -56], [-34, 72]],
  Oceania: [[112, -48], [180, 2]],
};

export const W = 1000;
export const H = 520;

/** Plum intensity scale for the dark stage: deep violet → bright orchid. */
export function shade(t: number): string {
  if (t <= 0) return "oklch(0.30 0.035 292)";
  const L = 0.4 + 0.4 * t;
  const C = 0.09 + 0.11 * t;
  const Hh = 292 + 26 * t;
  return `oklch(${L.toFixed(3)} ${C.toFixed(3)} ${Hh.toFixed(1)})`;
}
export const GOLD = "oklch(0.83 0.13 82)";
const BORDER = "oklch(1 0 0 / 0.13)";

interface Props {
  shapes: Shape[] | null;
  mode: MapMode;
  values: Record<string, number>;
  selected: string | null;
  continent: string | null;
  compare: string[];
  edges: { a: string; b: string; n: number }[];
  points: CityPoint[] | null;
  bubbleSource: "countries" | "cities";
  /** Average ROR coordinates per country, used for small states not drawn on the outline. */
  centres: Record<string, [number, number]>;
  reducedMotion: boolean;
  onPick: (code: string) => void;
  onPickCity: (p: CityPoint) => void;
  onHover: (h: HoverInfo | null) => void;
}

export function MapStage(p: Props) {
  const { shapes, mode, values } = p;
  const svgRef = useRef<SVGSVGElement>(null);
  const [view, setView] = useState({ k: 1, x: 0, y: 0 });
  const [rot, setRot] = useState<[number, number]>([-10, -18]);
  const [globeK, setGlobeK] = useState(1);
  const drag = useRef<{ x: number; y: number; moved: number; start: typeof view; rot: [number, number] } | null>(null);
  const idle = useRef(0);
  const max = useMemo(() => Math.max(1, ...Object.values(values)), [values]);
  const t = (n: number) => (n > 0 ? Math.log1p(n) / Math.log1p(max) : 0);

  // Flat projection, fitted to the chosen continent (a fixed frame, so Russia or overseas territories don't stretch it).
  const flat = useMemo<GeoProjection>(() => {
    const pr = geoEqualEarth();
    const box = p.continent ? CONTINENT_BOX[p.continent] : null;
    if (box) {
      const [[x0, y0], [x1, y1]] = box;
      const pts: [number, number][] = [];
      for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) pts.push([x0 + ((x1 - x0) * i) / 8, y0 + ((y1 - y0) * j) / 8]);
      pr.fitExtent([[20, 20], [W - 20, H - 20]], { type: "MultiPoint", coordinates: pts });
    } else if (shapes?.length) pr.fitExtent([[8, 8], [W - 8, H - 8]], { type: "FeatureCollection", features: shapes.filter((f) => f.id !== "AQ") } as FeatureCollection);
    else pr.fitSize([W, H], { type: "Sphere" });
    return pr;
  }, [p.continent, shapes]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- reset zoom when the continent or view changes
  useEffect(() => setView({ k: 1, x: 0, y: 0 }), [p.continent, mode]);

  const globe = useMemo(() => geoOrthographic().scale(235 * globeK).translate([W / 2, H / 2]).rotate([rot[0], rot[1]]).clipAngle(90), [rot, globeK]);
  const proj = mode === "globe" ? globe : flat;
  const path = useMemo(() => geoPath(proj), [proj]);

  // Slow spin while nobody is using the globe.
  useEffect(() => {
    if (mode !== "globe" || p.reducedMotion) return;
    let raf = 0;
    const tick = () => {
      if (!drag.current && Date.now() - idle.current > 2500) setRot(([l, f]) => [l + 0.06, f]);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [mode, p.reducedMotion]);

  // Turn the globe to the picked country.
  useEffect(() => {
    if (mode !== "globe" || !p.selected || !shapes) return;
    const f = shapes.find((s) => s.id === p.selected);
    const c = f ? geoCentroid(f) : p.centres[p.selected] ?? SMALL_COUNTRY_CENTRES[p.selected];
    if (!c) return;
    idle.current = Date.now() + 4000;
    const from = rot;
    const to: [number, number] = [-c[0], -c[1]];
    const dl = ((to[0] - from[0] + 540) % 360) - 180;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- jump straight to the country when motion is reduced
    if (p.reducedMotion) { setRot(to); return; }
    const t0 = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / 700);
      const e = 1 - Math.pow(1 - k, 3);
      setRot([from[0] + dl * e, from[1] + (to[1] - from[1]) * e]);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [p.selected, mode, shapes]);

  // Wheel zoom (non-passive so the page doesn't scroll while zooming the map).
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const f = Math.exp(-e.deltaY * 0.0015);
      idle.current = Date.now();
      if (mode === "globe") { setGlobeK((k) => Math.min(6, Math.max(0.7, k * f))); return; }
      const r = el.getBoundingClientRect();
      const px = ((e.clientX - r.left) / r.width) * W, py = ((e.clientY - r.top) / r.height) * H;
      setView((v) => {
        const k = Math.min(12, Math.max(1, v.k * f));
        if (k === 1) return { k: 1, x: 0, y: 0 };
        return { k, x: px - ((px - v.x) * k) / v.k, y: py - ((py - v.y) * k) / v.k };
      });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [mode]);

  const toSvg = (e: React.PointerEvent) => {
    const r = svgRef.current!.getBoundingClientRect();
    return { sx: e.clientX - r.left, sy: e.clientY - r.top, scale: W / r.width };
  };
  const onDown = (e: React.PointerEvent) => {
    drag.current = { x: e.clientX, y: e.clientY, moved: 0, start: view, rot };
    idle.current = Date.now();
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || e.buttons === 0) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    d.moved = Math.max(d.moved, Math.abs(dx) + Math.abs(dy));
    if (d.moved < 4) return;
    if (!(e.target as Element).hasPointerCapture?.(e.pointerId)) (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    const { scale } = toSvg(e);
    if (mode === "globe") {
      const s = 0.3 / globeK;
      setRot([d.rot[0] + dx * s, Math.max(-80, Math.min(80, d.rot[1] - dy * s))]);
    } else if (d.start.k > 1) {
      setView({ ...d.start, x: d.start.x + dx * scale, y: d.start.y + dy * scale });
    }
  };
  const onUp = () => {
    setTimeout(() => (drag.current = null), 0);
    idle.current = Date.now();
  };
  const clicked = () => !drag.current || drag.current.moved < 4;

  const zoomBy = (f: number) => {
    idle.current = Date.now();
    if (mode === "globe") return setGlobeK((k) => Math.min(6, Math.max(0.7, k * f)));
    setView((v) => {
      const k = Math.min(12, Math.max(1, v.k * f));
      if (k === 1) return { k: 1, x: 0, y: 0 };
      const cx = W / 2, cy = H / 2;
      return { k, x: cx - ((cx - v.x) * k) / v.k, y: cy - ((cy - v.y) * k) / v.k };
    });
  };
  const reset = () => { setView({ k: 1, x: 0, y: 0 }); setGlobeK(1); setRot([-10, -18]); };

  const hover = (e: React.PointerEvent, h: Omit<HoverInfo, "x" | "y">) => {
    const r = svgRef.current!.getBoundingClientRect();
    p.onHover({ ...h, x: e.clientX - r.left, y: e.clientY - r.top });
  };

  // Where each country's marker goes (outline centroid, ROR average, or a fixed centre for small states).
  const centreOf = useMemo(() => {
    const m: Record<string, [number, number]> = { ...SMALL_COUNTRY_CENTRES, ...p.centres };
    for (const f of shapes ?? []) if (f.id) m[f.id] = geoCentroid(f) as [number, number];
    // France's outline includes French Guiana, which pulls the centroid out to sea.
    m.FR = [2.4, 46.6];
    m.US = [-98.5, 39.5];
    m.NO = [9, 61];
    return m;
  }, [shapes, p.centres]);

  const muted = mode === "bubbles" || mode === "network";
  const inContinent = (code: string) => !p.continent || regionOf(code)?.continent === p.continent;
  const grat = useMemo(() => geoGraticule10(), []);
  const lineW = 1 / (mode === "globe" ? 1 : view.k);

  // ── Bubbles ──
  const bubbles = useMemo(() => {
    if (mode !== "bubbles" || p.bubbleSource !== "countries") return [];
    const maxV = Math.max(1, ...Object.values(values));
    return Object.entries(values)
      .filter(([c, n]) => n > 0 && centreOf[c] && inContinent(c))
      .map(([code, n]) => {
        const xy = flat(centreOf[code]);
        return xy ? { code, n, x: xy[0], y: xy[1], r: 3 + Math.sqrt(n / maxV) * 34 } : null;
      })
      .filter(Boolean)
      .sort((a, b) => b!.r - a!.r) as { code: string; n: number; x: number; y: number; r: number }[];
  }, [mode, p.bubbleSource, values, centreOf, flat, p.continent]);

  // City points grouped into clusters that split apart as you zoom in.
  const clusters = useMemo(() => {
    if (mode !== "bubbles" || p.bubbleSource !== "cities" || !p.points) return [];
    const cell = 26 / view.k;
    const grid = new Map<string, { x: number; y: number; n: number; items: CityPoint[] }>();
    for (const pt of p.points) {
      if (!inContinent(pt.country)) continue;
      const xy = flat([pt.lng, pt.lat]);
      if (!xy) continue;
      const key = `${Math.floor(xy[0] / cell)}:${Math.floor(xy[1] / cell)}`;
      const g = grid.get(key);
      if (g) { g.x = (g.x * g.n + xy[0] * pt.n) / (g.n + pt.n); g.y = (g.y * g.n + xy[1] * pt.n) / (g.n + pt.n); g.n += pt.n; g.items.push(pt); }
      else grid.set(key, { x: xy[0], y: xy[1], n: pt.n, items: [pt] });
    }
    const all = [...grid.values()];
    const maxN = Math.max(1, ...all.map((g) => g.n));
    return all.map((g) => ({ ...g, r: (2.5 + Math.sqrt(g.n / maxN) * 16) / view.k })).sort((a, b) => b.n - a.n);
  }, [mode, p.bubbleSource, p.points, view.k, flat, p.continent]);

  const edgeMax = Math.max(1, ...p.edges.map((e) => e.n));
  const focus = p.selected;

  return (
    <div className="relative h-full w-full">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="xMidYMid meet"
        className={`h-full w-full touch-none select-none ${mode === "globe" ? "cursor-grab active:cursor-grabbing" : view.k > 1 ? "cursor-grab active:cursor-grabbing" : ""}`}
        role="img"
        aria-label="World map. Use the search box or the country list to pick a country with the keyboard."
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerLeave={() => p.onHover(null)}
      >
        <defs>
          <radialGradient id="gim-ocean" cx="45%" cy="40%" r="65%">
            <stop offset="0%" stopColor="oklch(0.27 0.07 292)" />
            <stop offset="100%" stopColor="oklch(0.17 0.05 290)" />
          </radialGradient>
          <filter id="gim-glow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="3" result="b" />
            <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>
        <g transform={mode === "globe" ? undefined : `translate(${view.x} ${view.y}) scale(${view.k})`}>
          {mode === "globe" ? (
            <>
              <circle cx={W / 2} cy={H / 2} r={235 * globeK + 10} fill="none" stroke="oklch(0.7 0.15 300 / 0.18)" strokeWidth={14} filter="url(#gim-glow)" />
              <path d={path({ type: "Sphere" }) ?? ""} fill="url(#gim-ocean)" stroke="oklch(0.75 0.12 300 / 0.35)" strokeWidth={1} />
            </>
          ) : (
            null
          )}
          <path d={path(grat) ?? ""} fill="none" stroke="oklch(1 0 0 / 0.05)" strokeWidth={lineW * 0.8} />
          {!shapes && null}
          {shapes?.map((f, i) => {
            const code = f.id ?? "";
            if (code === "AQ" && mode !== "globe") return null;
            const n = code ? values[code] ?? 0 : 0;
            const sel = code && code === focus;
            const cmp = code && p.compare.includes(code);
            const dim = !inContinent(code);
            const d = path(f);
            if (!d) return null;
            const fill = muted ? (n > 0 ? "oklch(0.36 0.05 292)" : "oklch(0.29 0.03 292)") : shade(t(n));
            return (
              <path
                key={code || `x${i}`}
                d={d}
                data-code={code || undefined}
                className="gim-country"
                style={{ fill, opacity: dim ? 0.25 : 1, stroke: sel ? GOLD : cmp ? "oklch(0.8 0.12 200)" : BORDER, strokeWidth: (sel ? 1.8 : cmp ? 1.4 : 0.5) * lineW, cursor: code ? "pointer" : "default" }}
                onPointerMove={(e) => code && hover(e, { kind: "country", code, label: f.properties?.name ?? code, n })}
                onClick={() => code && clicked() && p.onPick(code)}
              />
            );
          })}
          {/* Selected country drawn again on top, so its gold outline is never hidden by a neighbour. */}
          {focus && shapes?.filter((f) => f.id === focus).map((f) => <path key="sel" d={path(f) ?? ""} fill="none" stroke={GOLD} strokeWidth={2 * lineW} filter="url(#gim-glow)" pointerEvents="none" />)}

          {mode === "bubbles" && bubbles.map((b) => (
            <g key={b.code} onPointerMove={(e) => hover(e, { kind: "country", code: b.code, label: b.code, n: b.n })} onClick={() => clicked() && p.onPick(b.code)} className="cursor-pointer">
              <circle cx={b.x} cy={b.y} r={b.r / view.k} style={{ fill: b.code === focus ? "oklch(0.83 0.13 82 / 0.75)" : "oklch(0.72 0.17 312 / 0.5)", stroke: b.code === focus ? GOLD : "oklch(0.88 0.08 312 / 0.9)", strokeWidth: 1 / view.k }} className="gim-bubble" />
            </g>
          ))}
          {mode === "bubbles" && clusters.map((c, i) => (
            <g key={i} className="cursor-pointer"
              onPointerMove={(e) => hover(e, { kind: c.items.length > 1 ? "cluster" : "city", label: c.items.length > 1 ? `${c.items.length} cities` : `${c.items[0].city}`, n: c.n, code: c.items[0].country, extra: c.items.length > 1 ? c.items.slice(0, 4).map((x) => x.city).join(", ") : undefined })}
              onClick={() => {
                if (!clicked()) return;
                if (c.items.length > 1) setView((v) => { const k = Math.min(12, v.k * 2.5); return { k, x: W / 2 - c.x * k, y: H / 2 - c.y * k }; });
                else p.onPickCity(c.items[0]);
              }}>
              <circle cx={c.x} cy={c.y} r={c.r} style={{ fill: c.items.length > 1 ? "oklch(0.72 0.17 312 / 0.55)" : "oklch(0.83 0.13 82 / 0.7)", stroke: "oklch(0.95 0.03 312 / 0.85)", strokeWidth: 0.8 / view.k }} />
              {c.items.length > 1 && c.r * view.k > 9 && <text x={c.x} y={c.y} dy="0.35em" textAnchor="middle" fontSize={10 / view.k} fill="white" pointerEvents="none" className="font-medium tabular-nums">{c.n}</text>}
            </g>
          ))}

          {mode === "network" && p.edges.map((e) => {
            const a = centreOf[e.a], b = centreOf[e.b];
            if (!a || !b) return null;
            const on = !focus || e.a === focus || e.b === focus;
            const d = path({ type: "LineString", coordinates: [a, b] });
            if (!d) return null;
            return (
              <path key={`${e.a}-${e.b}`} d={d} fill="none" style={{ stroke: on ? GOLD : "oklch(1 0 0 / 0.08)", strokeOpacity: on ? 0.35 + 0.6 * (e.n / edgeMax) : 1, strokeWidth: (0.6 + 3.2 * Math.sqrt(e.n / edgeMax)) * lineW, strokeLinecap: "round" }}
                onPointerMove={(ev) => hover(ev, { kind: "edge", label: `${e.a} ↔ ${e.b}`, n: e.n })} />
            );
          })}
          {mode === "network" && [...new Set(p.edges.flatMap((e) => [e.a, e.b]))].map((c) => {
            const xy = centreOf[c] && flat(centreOf[c]);
            if (!xy) return null;
            return <circle key={c} cx={xy[0]} cy={xy[1]} r={(c === focus ? 5 : 3) * lineW} style={{ fill: c === focus ? GOLD : "oklch(0.85 0.1 312)" }} className="cursor-pointer" onClick={() => clicked() && p.onPick(c)} onPointerMove={(e) => hover(e, { kind: "country", code: c, label: c })} />;
          })}
        </g>
      </svg>

      {!shapes && <div className="absolute inset-0 flex items-center justify-center"><Loader2 className="size-6 animate-spin text-white/60" aria-label="Loading map" /></div>}

      <div className="absolute bottom-3 right-3 flex flex-col overflow-hidden rounded-xl border border-white/15 bg-black/30 backdrop-blur" role="group" aria-label="Zoom">
        <button type="button" onClick={() => zoomBy(1.6)} className="p-2 text-white/80 hover:bg-white/10 hover:text-white" aria-label="Zoom in"><Plus className="size-4" /></button>
        <button type="button" onClick={() => zoomBy(1 / 1.6)} className="border-t border-white/10 p-2 text-white/80 hover:bg-white/10 hover:text-white" aria-label="Zoom out"><Minus className="size-4" /></button>
        <button type="button" onClick={reset} className="border-t border-white/10 p-2 text-white/80 hover:bg-white/10 hover:text-white" aria-label="Reset view"><RotateCcw className="size-4" /></button>
      </div>
    </div>
  );
}
