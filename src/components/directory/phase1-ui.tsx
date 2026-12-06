"use client";

/**
 * Shared pieces for both directories: account-sync notes, lists, saved-search
 * alerts, follow, compare and the world map.
 */
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { BellPlus, BellRing, CalendarPlus, Check, Columns3, Copy, Loader2, Plus, UserCheck, UserPlus, X } from "lucide-react";
import { geoEqualEarth, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import type { Topology, GeometryCollection } from "topojson-specification";
import type { Feature, Geometry } from "geojson";
import { apiFetch } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getAccountState, getServerAccountState, goSignIn, setFollow, subscribeAccount } from "./account-sync";

export function useAccount() {
  return useSyncExternalStore(subscribeAccount, getAccountState, getServerAccountState);
}

// ── Saved-sheet notes ──────────────────────────────────────────────────────

export function AccountSyncNote({ kind }: { kind: "OPP" | "ORG" }) {
  const acct = useAccount();
  const [copied, setCopied] = useState(false);
  if (acct.status === "unknown") return null;
  if (acct.status === "guest") {
    return (
      <div className="rounded-xl border border-dashed border-border bg-muted/30 p-3 text-xs leading-relaxed text-muted-foreground" data-testid="sync-guest">
        Kept on this device only.{" "}
        {kind === "OPP" ? "Sign in to keep your saves on every device, get an email before each deadline and add them all to your calendar." : "Sign in to keep your saves on every device and sort them into lists."}
        <div className="mt-2">
          <Button size="sm" variant="outline" onClick={goSignIn}>Sign in</Button>
        </div>
      </div>
    );
  }
  const abs = acct.calendarPath && typeof window !== "undefined" ? new URL(acct.calendarPath, window.location.origin).toString() : "";
  const webcal = abs.replace(/^https?:/, "webcal:");
  return (
    <div className="space-y-2 rounded-xl border border-border/70 bg-muted/30 p-3 text-xs leading-relaxed text-muted-foreground" data-testid="sync-on">
      <p><Check className="mr-1 inline size-3.5 text-emerald-600" aria-hidden />Synced to your account.</p>
      {kind === "OPP" && (
        <>
          <p>We email you 30, 7 and 1 day before each saved deadline, following your email settings. Always check the exact closing time on the official page.</p>
          {abs && (
            <div className="flex flex-wrap gap-2">
              <Button asChild size="sm" variant="outline" className="gap-1.5"><a href={webcal}><CalendarPlus className="size-3.5" /> Add all to my calendar</a></Button>
              <Button
                size="sm"
                variant="ghost"
                className="gap-1.5"
                onClick={async () => {
                  try { await navigator.clipboard.writeText(abs); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { toast.error("Couldn't copy the link."); }
                }}
              >
                {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />} {copied ? "Copied" : "Copy calendar link"}
              </Button>
            </div>
          )}
          <p className="text-[11px]">The calendar link is private to you. It updates on its own when you save or remove an opportunity.</p>
        </>
      )}
    </div>
  );
}

// ── Lists ──────────────────────────────────────────────────────────────────

/** Groups items by list name, the default list first. */
export function groupByList<T extends { list?: string }>(items: T[]): [string, T[]][] {
  const m = new Map<string, T[]>();
  for (const i of items) {
    const k = i.list || "Saved";
    m.set(k, [...(m.get(k) ?? []), i]);
  }
  return [...m.entries()].sort((a, b) => (a[0] === "Saved" ? -1 : b[0] === "Saved" ? 1 : a[0].localeCompare(b[0], "en")));
}

export function MoveToList({ current, lists, onMove, label }: { current: string; lists: string[]; onMove: (list: string) => Promise<string | null>; label: string }) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const move = async (list: string) => {
    const err = await onMove(list);
    if (err) toast.error(err);
  };
  if (adding) {
    return (
      <form
        className="mt-2 flex items-center gap-1.5"
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) void move(name.trim());
          setAdding(false);
          setName("");
        }}
      >
        <Input autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="New list name" aria-label="New list name" className="h-8 text-xs" />
        <Button type="submit" size="sm" className="h-8">Add</Button>
        <button type="button" onClick={() => setAdding(false)} aria-label="Cancel" className="rounded-md p-1 text-muted-foreground hover:bg-muted"><X className="size-3.5" /></button>
      </form>
    );
  }
  return (
    <select
      aria-label={`List for ${label}`}
      value={current}
      onChange={(e) => (e.target.value === "__new" ? setAdding(true) : void move(e.target.value))}
      className="mt-1.5 h-7 max-w-full rounded-md border border-border/70 bg-background px-1.5 text-[11px] text-muted-foreground"
    >
      {[...new Set(["Saved", ...lists, current])].map((l) => <option key={l} value={l}>{l}</option>)}
      <option value="__new">New list…</option>
    </select>
  );
}

// ── Saved-search alert ─────────────────────────────────────────────────────

export function SaveSearchButton({ kind, query, className = "" }: { kind: "KD_SEARCH" | "DIR_SEARCH"; query: string; className?: string }) {
  const acct = useAccount();
  const [state, setState] = useState<{ q: string; s: "idle" | "busy" | "done" }>({ q: query, s: "idle" });
  const s = state.q === query ? state.s : "idle";
  const create = async () => {
    if (acct.status !== "signed-in") {
      toast.message("Sign in to get an email when new matches are listed");
      goSignIn();
      return;
    }
    setState({ q: query, s: "busy" });
    try {
      const r = await apiFetch<{ alert: { label: string } }>("/api/alerts", { method: "POST", body: JSON.stringify({ kind, query, frequency: "DAILY" }) });
      setState({ q: query, s: "done" });
      toast.success(`${r.alert.label}. We'll email you when new matches are listed.`);
    } catch (e) {
      setState({ q: query, s: "idle" });
      toast.error(e instanceof Error ? e.message : "Couldn't create the alert");
    }
  };
  return (
    <Button variant="outline" className={`gap-2 ${className}`} onClick={create} disabled={s !== "idle"} data-testid="save-search">
      {s === "busy" ? <Loader2 className="size-4 animate-spin" /> : s === "done" ? <BellRing className="size-4 text-primary" /> : <BellPlus className="size-4" />}
      {s === "done" ? "Alert on" : "Email me new matches"}
    </Button>
  );
}

// ── Follow an organiser ────────────────────────────────────────────────────

export function FollowButton({ query, name, className = "" }: { query: string; name: string; className?: string }) {
  const acct = useAccount();
  const on = acct.follows.some((f) => f.toLowerCase() === query.toLowerCase());
  const [busy, setBusy] = useState(false);
  const click = async () => {
    if (acct.status !== "signed-in") {
      toast.message(`Sign in to follow ${name}`);
      goSignIn();
      return;
    }
    setBusy(true);
    try {
      await setFollow(query, !on);
      toast.success(on ? `Stopped following ${name}` : `Following ${name}. We'll email you when they have a new opportunity listed here.`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  };
  const Icon = busy ? Loader2 : on ? UserCheck : UserPlus;
  return (
    <Button type="button" variant="outline" className={`h-10 gap-1.5 ${className}`} onClick={click} disabled={busy} aria-pressed={on} data-testid="follow-organiser">
      <Icon className={`size-4 ${busy ? "animate-spin" : ""}`} /> {on ? "Following" : "Follow"}
    </Button>
  );
}

// ── Compare ────────────────────────────────────────────────────────────────

interface CompareItem { ref: string; title: string }
const COMPARE_MAX = 4;
const compareKeys = { OPP: "kd-compare-v1", ORG: "dirs-compare-v1" } as const;
const compareCache: Partial<Record<"OPP" | "ORG", CompareItem[]>> = {};
const compareListeners = new Set<() => void>();
const NONE: CompareItem[] = [];

function readCompare(kind: "OPP" | "ORG"): CompareItem[] {
  const c = compareCache[kind];
  if (c) return c;
  let v: CompareItem[] = [];
  try {
    const parsed = JSON.parse(localStorage.getItem(compareKeys[kind]) || "[]");
    v = Array.isArray(parsed) ? parsed.filter((x) => x && typeof x.ref === "string").slice(0, COMPARE_MAX) : [];
  } catch {
    v = [];
  }
  compareCache[kind] = v;
  return v;
}
function writeCompare(kind: "OPP" | "ORG", next: CompareItem[]) {
  compareCache[kind] = next;
  try {
    localStorage.setItem(compareKeys[kind], JSON.stringify(next));
  } catch {
    /* keep in memory */
  }
  compareListeners.forEach((l) => l());
}

export function useCompare(kind: "OPP" | "ORG") {
  const items = useSyncExternalStore(
    (l) => {
      compareListeners.add(l);
      return () => compareListeners.delete(l);
    },
    () => readCompare(kind),
    () => NONE,
  );
  return {
    items,
    has: (ref: string) => items.some((i) => i.ref === ref),
    toggle: (it: CompareItem) => {
      if (items.some((i) => i.ref === it.ref)) return writeCompare(kind, items.filter((i) => i.ref !== it.ref));
      if (items.length >= COMPARE_MAX) {
        toast.message(`You can compare up to ${COMPARE_MAX} at a time. Remove one first.`);
        return;
      }
      writeCompare(kind, [...items, it]);
    },
    clear: () => writeCompare(kind, []),
  };
}

export function CompareToggle({ kind, item, variant = "icon" }: { kind: "OPP" | "ORG"; item: CompareItem; variant?: "icon" | "full" }) {
  const c = useCompare(kind);
  const on = c.has(item.ref);
  const tone = on ? "border-[var(--royal-400)] bg-[var(--royal-100)]/60 text-[var(--royal-700)] dark:bg-[var(--royal-600)]/25 dark:text-[var(--royal-200)]" : "border-border/70 text-muted-foreground hover:border-primary/40 hover:text-primary";
  if (variant === "full") {
    return (
      <button type="button" onClick={() => c.toggle(item)} aria-pressed={on} className={`inline-flex h-10 items-center gap-2 rounded-lg border px-4 text-sm font-medium transition ${tone}`} data-testid="compare-toggle">
        <Columns3 className="size-4" aria-hidden /> {on ? "In compare" : "Compare"}
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        c.toggle(item);
      }}
      aria-pressed={on}
      aria-label={on ? `Remove ${item.title} from compare` : `Add ${item.title} to compare`}
      title={on ? "In compare" : "Compare"}
      className={`relative z-10 inline-flex size-9 shrink-0 items-center justify-center rounded-full border transition ${tone}`}
      data-testid="compare-toggle"
    >
      <Columns3 className="size-4" aria-hidden />
    </button>
  );
}

/** A bar along the bottom of the screen while items are picked for comparing. */
/** Takes no function props, so server pages can render it too. */
export function CompareTray({ kind }: { kind: "OPP" | "ORG" }) {
  const c = useCompare(kind);
  const href = (refs: string[]) => (kind === "OPP" ? `/directory/compare?s=${refs.join(",")}` : `/directories/compare?e=${refs.join(",")}`);
  if (!c.items.length) return null;
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border/70 bg-background/95 px-4 py-3 shadow-[0_-12px_30px_-20px_oklch(0.2_0.05_295/0.5)] backdrop-blur" role="region" aria-label="Compare" data-testid="compare-tray">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-2">
        <span className="text-sm font-medium">Compare</span>
        <ul className="flex min-w-0 flex-1 flex-wrap gap-1.5">
          {c.items.map((i) => (
            <li key={i.ref} className="inline-flex max-w-[14rem] items-center gap-1 rounded-full border border-border/70 bg-card px-2.5 py-1 text-xs">
              <span className="truncate">{i.title}</span>
              <button type="button" onClick={() => c.toggle(i)} aria-label={`Remove ${i.title}`} className="rounded-full p-0.5 text-muted-foreground hover:text-foreground"><X className="size-3" /></button>
            </li>
          ))}
          {c.items.length < COMPARE_MAX && <li className="inline-flex items-center gap-1 rounded-full border border-dashed border-border px-2.5 py-1 text-xs text-muted-foreground"><Plus className="size-3" /> add up to {COMPARE_MAX - c.items.length} more</li>}
        </ul>
        <button type="button" onClick={c.clear} className="text-xs text-muted-foreground underline-offset-2 hover:underline">Clear</button>
        {c.items.length >= 2 ? (
          <Button asChild size="sm"><Link href={href(c.items.map((i) => i.ref))} data-testid="compare-go">Compare {c.items.length}</Link></Button>
        ) : (
          <Button size="sm" disabled>Pick one more</Button>
        )}
      </div>
    </div>
  );
}

// ── World map ──────────────────────────────────────────────────────────────

type Countries = Feature<Geometry, { name: string }> & { id?: string };
let mapData: Promise<Countries[]> | null = null;
function loadMap(): Promise<Countries[]> {
  mapData ??= fetch("/maps/countries-110m.json")
    .then((r) => r.json())
    .then((t: Topology<{ countries: GeometryCollection<{ name: string }> }>) => (feature(t, t.objects.countries) as unknown as { features: Countries[] }).features);
  return mapData;
}

const W = 960;
const H = 470;
/** Shading steps: plum mixed into the card colour, so they read in light and dark themes. */
const SHADE = ["var(--muted)", 18, 34, 52, 72, 100].map((v) => (typeof v === "string" ? v : `color-mix(in oklch, var(--royal-600) ${v}%, var(--card))`));

/**
 * Counts per country on a world map. Darker means more listings. Clicking a
 * country calls onPick. A plain list of the top countries sits underneath,
 * for keyboards and screen readers.
 */
export function WorldMap({ counts, onPick, selected, noun, note }: { counts: Record<string, number>; onPick: (code: string) => void; selected?: string | null; noun: [string, string]; note?: string }) {
  const [shapes, setShapes] = useState<Countries[] | null>(null);
  const [hover, setHover] = useState<{ code: string; name: string; n: number } | null>(null);
  useEffect(() => {
    let live = true;
    loadMap().then((f) => live && setShapes(f)).catch(() => live && setShapes([]));
    return () => {
      live = false;
    };
  }, []);
  const path = useMemo(() => geoPath(geoEqualEarth().fitSize([W, H], { type: "Sphere" })), []);
  const max = Math.max(1, ...Object.values(counts));
  const level = (n: number) => (n <= 0 ? 0 : Math.min(5, 1 + Math.floor((Math.log(n) / Math.log(max + 1)) * 5)));
  const top = Object.entries(counts).filter(([c]) => /^[A-Z]{2}$/.test(c)).sort((a, b) => b[1] - a[1]).slice(0, 12);
  const name = (code: string) => {
    try { return new Intl.DisplayNames(["en"], { type: "region" }).of(code) ?? code; } catch { return code; }
  };
  return (
    <figure className="rounded-2xl border border-border/70 bg-card p-3 sm:p-4" data-testid="world-map">
      <div className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`World map of ${noun[1]} by country`}>
          <path d={path({ type: "Sphere" }) ?? ""} style={{ fill: "color-mix(in oklch, var(--muted) 40%, transparent)", stroke: "var(--border)" }} strokeWidth={0.6} />
          {shapes?.map((f, i) => {
            const code = f.id ?? "";
            const n = code ? counts[code] ?? 0 : 0;
            const lv = level(n);
            const isSel = selected && code === selected;
            return (
              <path
                key={code || i}
                d={path(f) ?? ""}
                className={n ? "cursor-pointer" : ""}
                style={{ fill: hover?.code === code && n ? "var(--gold-400)" : SHADE[lv], stroke: isSel ? "var(--gold-500)" : "var(--border)" }}
                strokeWidth={isSel ? 1.8 : 0.4}
                onMouseEnter={() => code && setHover({ code, name: name(code), n })}
                onMouseLeave={() => setHover(null)}
                onClick={() => n && code && onPick(code)}
              >
                <title>{`${name(code || "")}: ${n} ${n === 1 ? noun[0] : noun[1]}`}</title>
              </path>
            );
          })}
        </svg>
        {!shapes && <div className="absolute inset-0 flex items-center justify-center"><Loader2 className="size-5 animate-spin text-muted-foreground" aria-label="Loading map" /></div>}
        {hover && (
          <div className="pointer-events-none absolute left-3 top-3 rounded-lg border border-border/70 bg-background/95 px-2.5 py-1.5 text-xs shadow-sm">
            <span className="font-medium">{hover.name}</span> · {hover.n} {hover.n === 1 ? noun[0] : noun[1]}
          </div>
        )}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
        <span>Fewer</span>
        <span className="flex gap-0.5" aria-hidden>{[1, 2, 3, 4, 5].map((l) => <svg key={l} width="14" height="10"><rect width="14" height="10" rx="2" style={{ fill: SHADE[l] }} /></svg>)}</span>
        <span>More</span>
        <span className="ml-auto">Map outlines: Natural Earth (public domain).</span>
      </div>
      {note && <p className="mt-1 text-[11px] text-muted-foreground">{note}</p>}
      {top.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-1.5" aria-label={`Countries with the most ${noun[1]}`}>
          {top.map(([code, n]) => (
            <li key={code}>
              <button type="button" onClick={() => onPick(code)} aria-pressed={selected === code} className={`rounded-full border px-2.5 py-1 text-xs transition ${selected === code ? "border-primary bg-primary text-primary-foreground" : "border-border/70 hover:border-primary/40"}`}>
                {name(code)} <span className="tabular-nums opacity-70">{n}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </figure>
  );
}
