/**
 * Search and filter state for the Global Directories, kept in the URL so
 * every search can be shared and bookmarked (like /directory).
 */
import { COLLECTION_KEYS } from "./collections";
import { LAYER_KEYS } from "./map-layers";

export const DIR_SORTS = ["relevance", "name", "newest", "country"] as const;
export type DirSort = (typeof DIR_SORTS)[number];
export const DIR_SOURCES = ["CURATED", "ROR", "RE3DATA", "DOAJ", "OPENALEX", "WIKIDATA", "OPENAIRE"] as const;
export const DIR_PAGE_SIZE = 24;

export interface DirQuery {
  /** Directory key; null searches every directory. */
  dir: string | null;
  q: string;
  category: string | null;
  country: string | null;
  source: string | null;
  /** Only entries with premium fields sourced from a registry. */
  premium: boolean;
  /** Global Intelligence Map layers (several collections each), so the map's links show the same counts. */
  layers: string[];
  /** An exact city, as the map's city lists count it. */
  city: string | null;
  sort: DirSort;
  page: number;
}

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export function parseDirQuery(sp: SP, fixedDir?: string): DirQuery {
  const dir = fixedDir ?? one(sp.dir);
  const country = one(sp.country).toUpperCase();
  const source = one(sp.source).toUpperCase();
  const sort = one(sp.sort) as DirSort;
  const page = Math.floor(Number(one(sp.page)) || 1);
  return {
    dir: COLLECTION_KEYS.includes(dir) ? dir : null,
    q: one(sp.q).trim().slice(0, 120),
    category: one(sp.category).trim().slice(0, 80) || null,
    country: /^([A-Z]{2}|INTL)$/.test(country) ? country : null,
    source: (DIR_SOURCES as readonly string[]).includes(source) ? source : null,
    premium: one(sp.premium) === "1",
    layers: [...new Set(one(sp.layer).split(","))].filter((k) => LAYER_KEYS.includes(k)),
    city: one(sp.city).trim().slice(0, 80) || null,
    sort: DIR_SORTS.includes(sort) ? sort : "relevance",
    page: Math.min(Math.max(page, 1), 500),
  };
}

/** Query string for a state, leaving out defaults. `withDir` is false on a directory's own page. */
export function dirQueryString(q: Partial<DirQuery>, withDir = true): string {
  const p = new URLSearchParams();
  if (withDir && q.dir) p.set("dir", q.dir);
  if (q.q) p.set("q", q.q);
  if (q.category) p.set("category", q.category);
  if (q.country) p.set("country", q.country);
  if (q.source) p.set("source", q.source);
  if (q.premium) p.set("premium", "1");
  if (q.layers?.length) p.set("layer", q.layers.join(","));
  if (q.city) p.set("city", q.city);
  if (q.sort && q.sort !== "relevance") p.set("sort", q.sort);
  if (q.page && q.page > 1) p.set("page", String(q.page));
  const s = p.toString();
  return s ? `?${s}` : "";
}

export function isFiltered(q: DirQuery): boolean {
  return !!(q.q || q.category || q.country || q.source || q.premium || q.layers.length || q.city);
}
