"use client";

import { pushClear, pushMove, pushRemove, pushSave, registerSync, type ServerSave } from "./account-sync";
import { useSyncExternalStore } from "react";
import {
  Accessibility, BadgeCheck, BookOpen, Bookmark, BookmarkCheck, Briefcase, CalendarDays, Cpu, FlaskConical, Globe2, GraduationCap, HeartHandshake, Library, Network, Plane, Sprout, MessageSquarePlus, TrendingUp, Award, Users, type LucideIcon,
} from "lucide-react";
import { VERIFICATION_LABEL, daysLeft, type Verification } from "@/lib/knowledge-directory";

export const AREA_ICON: Record<string, LucideIcon> = {
  scholarships: GraduationCap, events: CalendarDays, "free-learning": BookOpen, research: FlaskConical, professional: TrendingUp,
  careers: Briefcase, entrepreneurship: Sprout, mobility: Plane, mentorship: Users, awards: Award, "open-knowledge": Library,
  "social-impact": HeartHandshake, digital: Cpu, networks: Network, inclusion: Accessibility,
};

/** "{org}" is replaced with the site's own name (see verificationHelp). */
export const VERIFICATION_HELP: Record<Verification, string> = {
  VERIFIED: "{org} checked every key fact against the organiser's own page and recorded the evidence. Re-checked at least every 30 days.",
  SOURCE_LISTED: "Taken from the organiser's own pages and checked before listing. Always confirm details on the official site before you apply.",
  COMMUNITY: "Suggested by a member of the public and given a basic review. Treat with extra care and confirm everything on the official site.",
};
export const verificationHelp = (v: Verification, org: string) => VERIFICATION_HELP[v].replace("{org}", org);

export function TrustBadge({ v, size = "sm" }: { v: string; size?: "sm" | "md" }) {
  const key = (v in VERIFICATION_LABEL ? v : "COMMUNITY") as Verification;
  const tone =
    key === "VERIFIED" ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
    : key === "SOURCE_LISTED" ? "border-[var(--royal-400)]/40 bg-[var(--royal-400)]/10 text-[var(--royal-700)]"
    : "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300";
  const Icon = key === "VERIFIED" ? BadgeCheck : key === "SOURCE_LISTED" ? Globe2 : MessageSquarePlus;
  return (
    <span title={verificationHelp(key, "We")} className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border font-medium ${tone} ${size === "md" ? "px-2.5 py-1 text-xs" : "px-2 py-0.5 text-[11px]"}`}>
      <Icon className={size === "md" ? "size-3.5" : "size-3"} aria-hidden />
      {VERIFICATION_LABEL[key]}
    </span>
  );
}

/** A programme with no published dates that isn't always open: its dates vary or haven't been announced. */
export function isUndated(o: { rolling: boolean; closesAt: string | null; opensAt?: string | null; startsAt?: string | null }): boolean {
  return !o.rolling && !o.closesAt && !o.opensAt && !o.startsAt;
}

export function StatusDot({ status }: { status: string }) {
  const cls =
    status === "OPEN" ? "bg-emerald-500" : status === "UPCOMING" ? "bg-sky-500" : status === "SUSPENDED" ? "bg-amber-500" : "bg-muted-foreground/50";
  return (
    <span className="relative inline-flex size-2">
      {status === "OPEN" && <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-60 motion-reduce:hidden" />}
      <span className={`relative inline-flex size-2 rounded-full ${cls}`} />
    </span>
  );
}

// A shared minute clock. Null during the server render and hydration, so the
// first paint matches the server; the real time arrives right after.
const clockListeners = new Set<() => void>();
let clockNow: number | null = null;
let clockTimer: ReturnType<typeof setInterval> | null = null;
function subscribeClock(l: () => void) {
  clockListeners.add(l);
  if (clockNow === null) queueMicrotask(() => { clockNow = Date.now(); clockListeners.forEach((f) => f()); });
  if (!clockTimer) clockTimer = setInterval(() => { clockNow = Date.now(); clockListeners.forEach((f) => f()); }, 60_000);
  return () => {
    clockListeners.delete(l);
    if (!clockListeners.size && clockTimer) { clearInterval(clockTimer); clockTimer = null; }
  };
}
/** The current time (updated every minute) once the page is running in the browser; null before. */
export function useNow(): number | null {
  return useSyncExternalStore(subscribeClock, () => clockNow, () => null);
}

/** Calendar days left in the organiser's zone, recalculated in the browser so cached pages never show a stale count. -1 = passed. */
export function useDaysLeft(closesAt: string | null, rolling: boolean, tz: string | null = null): number | null {
  const now = useNow();
  if (!closesAt || rolling || now === null) return null;
  return daysLeft(new Date(closesAt), new Date(now), tz) ?? -1;
}

export function Countdown({ closesAt, rolling, status, compact, tz = null, startsAt = null }: { closesAt: string | null; rolling: boolean; status: string; compact?: boolean; tz?: string | null; startsAt?: string | null }) {
  const days = useDaysLeft(closesAt, rolling, tz);
  if (status === "SUSPENDED") return <span className="text-xs font-medium text-amber-700 dark:text-amber-300">Suspended</span>;
  if (status === "UPCOMING") return <span className="text-xs font-medium text-sky-700 dark:text-sky-300">Opens soon</span>;
  if (rolling) return <span className="text-xs font-medium text-emerald-700 dark:text-emerald-300">Open any time</span>;
  if (!closesAt && startsAt) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/10 px-2 py-0.5 text-xs font-semibold text-sky-700 dark:text-sky-300">
        <CalendarDays className="size-3" aria-hidden /> {fmtDate(startsAt, tz)}
      </span>
    );
  }
  if (!closesAt) return <span className="text-xs font-medium text-sky-700 dark:text-sky-300">Dates vary: see official site</span>;
  if (days === null) return <span className="text-xs text-muted-foreground">&nbsp;</span>;
  if (days < 0 || status === "CLOSED") return <span className="text-xs font-medium text-muted-foreground">Closed</span>;
  const urgent = days <= 7;
  const soon = days <= 21;
  const label = days === 0 ? "Closes today" : days === 1 ? "Closes tomorrow" : `${days} days left`;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${
        urgent ? "bg-rose-500/12 text-rose-700 dark:text-rose-300" : soon ? "bg-amber-500/12 text-amber-800 dark:text-amber-300" : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
      }`}
    >
      {!compact && <span aria-hidden className={`size-1.5 rounded-full ${urgent ? "bg-rose-500" : soon ? "bg-amber-500" : "bg-emerald-500"}`} />}
      {label}
    </span>
  );
}

// ── Saved list: on this device for guests, synced to the account once signed in ──

export interface SavedItem {
  slug: string;
  title: string;
  organiserName: string;
  closesAt: string | null;
  rolling: boolean;
  timezone?: string | null;
  list?: string;
}

const KEY = "kd-saved-v1";
const listeners = new Set<() => void>();
let cache: SavedItem[] | null = null;

function read(): SavedItem[] {
  if (cache) return cache;
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "[]");
    cache = Array.isArray(v) ? v.filter((x) => x && typeof x.slug === "string").slice(0, 500) : [];
  } catch {
    cache = [];
  }
  return cache;
}
function write(next: SavedItem[]) {
  cache = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* private mode: keep in memory for this visit */
  }
  listeners.forEach((l) => l());
}
const EMPTY: SavedItem[] = [];

const toServer = (i: SavedItem) => ({
  ref: i.slug,
  title: i.title,
  list: i.list,
  data: { organiserName: i.organiserName, closesAt: i.closesAt, rolling: i.rolling, timezone: i.timezone ?? null },
});
function fromServer(s: ServerSave): SavedItem {
  const d = s.data as { organiserName?: string; closesAt?: string | null; rolling?: boolean; timezone?: string | null };
  return { slug: s.ref, title: s.title, organiserName: d.organiserName ?? "", closesAt: d.closesAt ?? null, rolling: !!d.rolling, timezone: d.timezone ?? null, list: s.list };
}
function startSync() {
  registerSync({ kind: "OPP", local: () => read().map(toServer), apply: (items) => write(items.map(fromServer)) });
}

export function useSaved() {
  const items = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      startSync();
      const onStorage = (e: StorageEvent) => {
        if (e.key === KEY) {
          cache = null;
          l();
        }
      };
      window.addEventListener("storage", onStorage);
      return () => {
        listeners.delete(l);
        window.removeEventListener("storage", onStorage);
      };
    },
    read,
    () => EMPTY,
  );
  return {
    items,
    has: (slug: string) => items.some((i) => i.slug === slug),
    toggle: (item: SavedItem) => {
      if (items.some((i) => i.slug === item.slug)) {
        write(items.filter((i) => i.slug !== item.slug));
        void pushRemove("OPP", item.slug);
      } else {
        write([item, ...items]);
        void pushSave("OPP", toServer(item));
      }
    },
    remove: (slug: string) => {
      write(items.filter((i) => i.slug !== slug));
      void pushRemove("OPP", slug);
    },
    move: async (slug: string, list: string) => {
      const err = await pushMove("OPP", slug, list);
      if (!err) write(read().map((i) => (i.slug === slug ? { ...i, list } : i)));
      return err;
    },
    clear: () => {
      write([]);
      void pushClear("OPP");
    },
  };
}

export function SaveButton({ item, variant = "icon" }: { item: SavedItem; variant?: "icon" | "full" }) {
  const saved = useSaved();
  const on = saved.has(item.slug);
  const Icon = on ? BookmarkCheck : Bookmark;
  if (variant === "full") {
    return (
      <button
        type="button"
        onClick={() => saved.toggle(item)}
        aria-pressed={on}
        className={`inline-flex h-10 items-center gap-2 rounded-lg border px-4 text-sm font-medium transition ${
          on ? "border-[var(--gold-400)] bg-[var(--gold-400)]/15 text-[var(--gold-600)] dark:text-[var(--gold-300)]" : "border-border hover:border-primary/40"
        }`}
      >
        <Icon className="size-4" aria-hidden /> {on ? "Saved" : "Save"}
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        saved.toggle(item);
      }}
      aria-pressed={on}
      aria-label={on ? `Remove ${item.title} from saved` : `Save ${item.title}`}
      className={`relative z-10 inline-flex size-9 items-center justify-center rounded-full border transition ${
        on ? "border-[var(--gold-400)] bg-[var(--gold-400)]/15 text-[var(--gold-600)] dark:text-[var(--gold-300)]" : "border-border/70 text-muted-foreground hover:border-primary/40 hover:text-primary"
      }`}
    >
      <Icon className="size-4" aria-hidden />
    </button>
  );
}

/** "15 Jan 2027" in the organiser's zone (or UTC). */
export function fmtDate(iso: string, tz: string | null, withTime = false): string {
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: tz || "UTC",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
}

export function countryName(code: string): string {
  if (code === "WORLDWIDE") return "Worldwide";
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}
