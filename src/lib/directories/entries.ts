import { DIRECTORY_COLLECTIONS, collectionByKey } from "./collections";
import { INSTITUTION_ENTRIES } from "./entries-institutions";
import { KNOWLEDGE_ENTRIES } from "./entries-knowledge";
import { BUSINESS_ENTRIES } from "./entries-business";

/** A starter entry, curated by hand from the organisation's own website. */
export interface StarterEntry {
  collection: string;
  name: string;
  /** One of the collection's categories, exactly as written there. */
  category: string;
  /** ISO 3166-1 alpha-2 code of the headquarters, "EU" for EU bodies, or "INTL" when there is no single base. */
  country: string;
  city?: string;
  /** The organisation's own homepage. */
  url: string;
  /** Our own words, never copied from the organisation. */
  summary: string;
}

export interface DirectoryEntry extends StarterEntry {
  slug: string;
  /** Starter entries are always source-listed: taken from the organisation's own site, not yet checked in depth. */
  verification: "SOURCE_LISTED";
}

/** Date the starter entries were last compiled from official websites. */
export const ENTRIES_CHECKED_ON = "2026-12-05";

export function slugify(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export const DIRECTORY_ENTRIES: readonly DirectoryEntry[] = [...INSTITUTION_ENTRIES, ...KNOWLEDGE_ENTRIES, ...BUSINESS_ENTRIES].map((e) => ({
  ...e,
  slug: slugify(e.name),
  verification: "SOURCE_LISTED" as const,
}));

export function entriesIn(collection: string): DirectoryEntry[] {
  return DIRECTORY_ENTRIES.filter((e) => e.collection === collection).sort((a, b) => a.name.localeCompare(b.name, "en"));
}

export function findEntry(collection: string, slug: string): DirectoryEntry | undefined {
  return DIRECTORY_ENTRIES.find((e) => e.collection === collection && e.slug === slug);
}

export function countByCollection(): Record<string, number> {
  const out: Record<string, number> = Object.fromEntries(DIRECTORY_COLLECTIONS.map((c) => [c.key, 0]));
  for (const e of DIRECTORY_ENTRIES) out[e.collection] = (out[e.collection] ?? 0) + 1;
  return out;
}

/** Country name for display: "International" for INTL, the English region name otherwise. */
export function countryName(code: string): string {
  if (code === "INTL") return "International";
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}

/** Plain-text filter used by the collection page. */
export function filterEntries(list: readonly DirectoryEntry[], q: { text?: string; category?: string; country?: string }): DirectoryEntry[] {
  const t = (q.text ?? "").trim().toLowerCase();
  return list.filter(
    (e) =>
      (!q.category || e.category === q.category) &&
      (!q.country || e.country === q.country) &&
      (!t || `${e.name} ${e.summary} ${e.category} ${e.city ?? ""} ${countryName(e.country)}`.toLowerCase().includes(t)),
  );
}

export { collectionByKey };
