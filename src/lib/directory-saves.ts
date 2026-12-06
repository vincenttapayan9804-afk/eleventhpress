/**
 * Saved items, saved-search alerts, organiser follows and deadline reminders
 * for the Knowledge Directory and the Global Directories.
 *
 * Pure, browser-safe helpers live here (tested in directory-saves.test.ts);
 * the database work and the signed calendar token are in directory-saves-server.ts.
 */
import { areaByKey, FUNDING_LABEL, LEVEL_LABEL, parseDirectoryQuery } from "@/lib/knowledge-directory";
import { DIRECTORY_COLLECTIONS } from "@/lib/directories/collections";
import { countryName } from "@/lib/directories/country";
import { parseDirQuery } from "@/lib/directories/query";
import { MAP_LAYERS } from "@/lib/directories/map-layers";

export const SAVE_KINDS = ["OPP", "ORG"] as const;
export type SaveKind = (typeof SAVE_KINDS)[number];

/** Alert kinds owned by the directories (src/lib/reading-alerts.ts handles the rest). */
export const DIRECTORY_ALERT_KINDS = ["KD_SEARCH", "DIR_SEARCH", "KD_ORGANISER"] as const;
export type DirectoryAlertKind = (typeof DIRECTORY_ALERT_KINDS)[number];
export const isDirectoryAlertKind = (k: string): k is DirectoryAlertKind => (DIRECTORY_ALERT_KINDS as readonly string[]).includes(k);

export const MAX_SAVES = 500;
export const MAX_LISTS = 20;
export const DEFAULT_LIST = "Saved";
/** Days before a saved deadline when a reminder goes out. */
export const REMINDER_DAYS = [30, 7, 1] as const;

const DAY = 86_400_000;

/** A list name as typed: trimmed, single-spaced, at most 40 characters. Empty becomes the default list. */
export function cleanListName(s: unknown): string {
  const v = typeof s === "string" ? s.replace(/\s+/g, " ").trim().slice(0, 40) : "";
  return v || DEFAULT_LIST;
}

/** A save reference: an opportunity slug, or "collection/slug" for an organisation. */
export function validRef(kind: SaveKind, ref: unknown): ref is string {
  if (typeof ref !== "string" || ref.length > 200) return false;
  return kind === "OPP" ? /^[a-z0-9][a-z0-9-]*$/.test(ref) : /^[a-z0-9-]+\/[a-z0-9][a-z0-9-]*$/.test(ref);
}

// ── Saved-search alerts ────────────────────────────────────────────────────

/** Keeps only the filters that mean something for an alert (no page, no sort). */
export function normaliseSearch(kind: "KD_SEARCH" | "DIR_SEARCH", qs: string): string {
  const sp = Object.fromEntries(new URLSearchParams(qs.replace(/^\?/, "")));
  const p = new URLSearchParams();
  if (kind === "KD_SEARCH") {
    const q = parseDirectoryQuery(sp);
    if (q.q) p.set("q", q.q);
    if (q.area) p.set("area", q.area);
    if (q.funding.length) p.set("funding", q.funding.join(","));
    if (q.selection.length) p.set("selection", q.selection.join(","));
    if (q.format.length) p.set("format", q.format.join(","));
    if (q.country) p.set("country", q.country);
    if (q.level) p.set("level", q.level);
    if (q.field) p.set("field", q.field);
    if (q.language) p.set("language", q.language);
    if (q.fee) p.set("fee", q.fee);
  } else {
    const q = parseDirQuery(sp);
    if (q.dir) p.set("dir", q.dir);
    if (q.q) p.set("q", q.q);
    if (q.category) p.set("category", q.category);
    if (q.country) p.set("country", q.country);
    if (q.source) p.set("source", q.source);
    if (q.premium) p.set("premium", "1");
    if (q.layers.length) p.set("layer", q.layers.join(","));
    if (q.city) p.set("city", q.city);
  }
  return p.toString();
}

/** "follow" queries are stored as "Name|host" so a follow matches by name or website. */
export function organiserQuery(name: string, url?: string | null): string {
  let host = "";
  try {
    host = url ? new URL(url).hostname.replace(/^www\./, "").toLowerCase() : "";
  } catch {
    host = "";
  }
  return `${name.replace(/\|/g, " ").trim().slice(0, 150)}${host ? `|${host}` : ""}`;
}

export function parseOrganiserQuery(q: string): { name: string; host: string | null } {
  const [name, host] = q.split("|");
  return { name: (name ?? "").trim(), host: host?.trim() || null };
}

/** A plain-language name for a directory alert. */
export function directoryAlertLabel(kind: string, query: string): string {
  if (kind === "KD_ORGANISER") return `New opportunities from ${parseOrganiserQuery(query).name}`;
  if (kind === "KD_SEARCH") {
    const q = parseDirectoryQuery(Object.fromEntries(new URLSearchParams(query)));
    const bits = [
      q.area ? areaByKey(q.area)?.short ?? areaByKey(q.area)?.label : null,
      q.q ? `“${q.q}”` : null,
      ...q.funding.map((f) => FUNDING_LABEL[f as keyof typeof FUNDING_LABEL]),
      q.level ? LEVEL_LABEL[q.level as keyof typeof LEVEL_LABEL] : null,
      q.field ? q.field : null,
      q.country ? `open to ${countryName(q.country)}` : null,
      q.fee ? "no fee" : null,
    ].filter(Boolean);
    return `New opportunities${bits.length ? `: ${bits.join(" · ")}` : ""}`;
  }
  if (kind === "DIR_SEARCH") {
    const q = parseDirQuery(Object.fromEntries(new URLSearchParams(query)));
    const dir = q.dir ? DIRECTORY_COLLECTIONS.find((c) => c.key === q.dir)?.short : null;
    const layers = q.layers.map((k) => MAP_LAYERS.find((l) => l.key === k)?.short ?? k);
    const bits = [dir, ...layers, q.category, q.q ? `“${q.q}”` : null, q.city, q.country ? countryName(q.country) : null].filter(Boolean);
    return `New organisations${bits.length ? `: ${bits.join(" · ")}` : ""}`;
  }
  return query;
}

/** Where an alert's "Open" link goes. */
export function directoryAlertLink(kind: string, rawQuery: string): string {
  const query = rawQuery === "all" ? "" : rawQuery;
  if (kind === "KD_SEARCH") return `/directory${query ? `?${query}&sort=newest` : "?sort=newest"}`;
  if (kind === "DIR_SEARCH") {
    const sp = new URLSearchParams(query);
    const dir = sp.get("dir");
    sp.delete("dir");
    sp.set("sort", "newest");
    return `/directories${dir ? `/${dir}` : ""}?${sp.toString()}`;
  }
  return `/directory?q=${encodeURIComponent(parseOrganiserQuery(query).name)}&status=all&sort=newest`;
}

// ── Deadline reminders ─────────────────────────────────────────────────────

/**
 * Which reminder (30, 7 or 1 days before) is due for a saved deadline, and
 * which thresholds to mark as done. Only the nearest due one is sent, so a
 * save made 5 days before the deadline gets the 7-day email, not three.
 */
export function reminderDue(closesAt: Date | null, sent: number[], now: Date): { send: number | null; mark: number[] } {
  if (!closesAt) return { send: null, mark: [] };
  const left = closesAt.getTime() - now.getTime();
  if (left <= 0) return { send: null, mark: [] };
  const days = left / DAY;
  const due = REMINDER_DAYS.filter((d) => days <= d);
  if (!due.length) return { send: null, mark: [] };
  const nearest = Math.min(...due);
  if (sent.includes(nearest)) return { send: null, mark: [] };
  return { send: nearest, mark: [...new Set([...sent, ...due])].sort((a, b) => b - a) };
}

export function reminderTitle(days: number, title: string): string {
  return days <= 1 ? `Closes within a day: ${title}` : `Closes in ${days} days: ${title}`;
}

// ── Compare ────────────────────────────────────────────────────────────────

export const MAX_COMPARE = 4;

/** Up to four distinct, valid refs from a comma-separated URL value. */
export function compareRefs(kind: SaveKind, raw: string | string[] | undefined): string[] {
  const v = Array.isArray(raw) ? raw.join(",") : raw ?? "";
  return [...new Set(v.split(",").map((s) => s.trim()).filter((s) => validRef(kind, s)))].slice(0, MAX_COMPARE);
}
