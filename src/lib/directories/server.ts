import type { Prisma, DirectoryRecord } from "@prisma/client";
import { db } from "@/lib/db";
import { DIRECTORY_COLLECTIONS } from "./collections";
import { DIRECTORY_ENTRIES, ENTRIES_CHECKED_ON, slugify } from "./entries";
import { hostKey, type ImportedRecord } from "./importers/mappers";
import { DIR_PAGE_SIZE, DIR_SOURCES, type DirQuery } from "./query";
import { countryName } from "./country";
import { layerWhere } from "./map-layers";
import type { DirSearchResult, PublicRecord } from "./types";

const VISIBLE = { hidden: false } as const;

export function toPublic(r: DirectoryRecord): PublicRecord {
  const d = (r.details ?? {}) as { premium?: Record<string, string>; facts?: Record<string, string> };
  return {
    id: r.id, collection: r.collection, slug: r.slug, name: r.name, category: r.category, country: r.country, city: r.city,
    url: r.url, summary: r.summary, source: r.source, sourceUrl: r.sourceUrl, licence: r.licence, verification: r.verification,
    premium: d.premium ?? {}, facts: d.facts ?? {}, lastSyncedAt: r.lastSyncedAt.toISOString(),
  };
}

/** Static fallback when the database can't be reached, so pages still show the curated entries. */
function staticRecords(): PublicRecord[] {
  const at = new Date(`${ENTRIES_CHECKED_ON}T12:00:00Z`).toISOString();
  return DIRECTORY_ENTRIES.map((e) => ({
    id: `curated:${e.collection}/${e.slug}`, collection: e.collection, slug: e.slug, name: e.name, category: e.category, country: e.country,
    city: e.city ?? null, url: e.url, summary: e.summary, source: "CURATED", sourceUrl: null, licence: null, verification: "SOURCE_LISTED",
    premium: {}, facts: {}, lastSyncedAt: at,
  }));
}

// ── Curated starters ────────────────────────────────────────────────────────

const STARTER_VERSION = `${ENTRIES_CHECKED_ON}:${DIRECTORY_ENTRIES.length}`;
let ensured = false;
let ensuring: Promise<void> | null = null;

/** Copies the curated entries into the database once per release (idempotent). */
export async function syncStarters(): Promise<{ upserted: number }> {
  const at = new Date(`${ENTRIES_CHECKED_ON}T12:00:00Z`);
  for (const e of DIRECTORY_ENTRIES) {
    const data = { collection: e.collection, slug: e.slug, name: e.name, category: e.category, country: e.country, city: e.city ?? null, url: e.url, host: hostKey(e.url), summary: e.summary, lastSyncedAt: at };
    await db.directoryRecord.upsert({
      where: { source_sourceId: { source: "CURATED", sourceId: `${e.collection}/${e.slug}` } },
      update: data,
      create: { ...data, source: "CURATED", sourceId: `${e.collection}/${e.slug}`, verification: "SOURCE_LISTED" },
    });
  }
  await db.directorySyncState.upsert({
    where: { key: "CURATED" },
    update: { lastRunAt: new Date(), lastOkAt: new Date(), lastError: STARTER_VERSION, imported: DIRECTORY_ENTRIES.length },
    create: { key: "CURATED", lastRunAt: new Date(), lastOkAt: new Date(), lastError: STARTER_VERSION, imported: DIRECTORY_ENTRIES.length },
  });
  return { upserted: DIRECTORY_ENTRIES.length };
}

export async function ensureStarters(): Promise<void> {
  if (ensured) return;
  ensuring ??= (async () => {
    try {
      const s = await db.directorySyncState.findUnique({ where: { key: "CURATED" }, select: { lastError: true } });
      if (s?.lastError !== STARTER_VERSION) await syncStarters();
      ensured = true;
    } catch (e) {
      console.error("[directories] starter sync failed", e);
    } finally {
      ensuring = null;
    }
  })();
  await ensuring;
}

// ── Importing ───────────────────────────────────────────────────────────────

async function freeSlug(collection: string, name: string, sourceId: string): Promise<string> {
  const base = slugify(name) || "entry";
  const taken = await db.directoryRecord.findUnique({ where: { collection_slug: { collection, slug: base } }, select: { id: true } });
  if (!taken) return base;
  return `${base.slice(0, 70)}-${sourceId.toLowerCase().replace(/[^a-z0-9]/g, "").slice(-6)}`;
}

/** Saves one page of imported records: updates known ones, adds new ones, skips duplicates of entries from another source. */
export async function saveImported(records: ImportedRecord[]): Promise<{ added: number; updated: number; skipped: number }> {
  const out = { added: 0, updated: 0, skipped: 0 };
  if (!records.length) return out;
  const source = records[0].source;
  const existing = await db.directoryRecord.findMany({ where: { source, sourceId: { in: records.map((r) => r.sourceId) } }, select: { id: true, sourceId: true, collection: true } });
  const known = new Map(existing.map((r) => [r.sourceId, r]));
  const now = new Date();
  for (const r of records) {
    const host = hostKey(r.url);
    const data = {
      name: r.name, category: r.category, country: r.country, city: r.city, url: r.url, host, summary: r.summary,
      sourceUrl: r.sourceUrl, licence: r.licence, details: r.details as unknown as Prisma.InputJsonValue,
      hasPremium: Object.keys(r.details.premium).length > 0, lastSyncedAt: now,
    };
    const prev = known.get(r.sourceId);
    if (prev) {
      // One organisation can carry two registry types (say funder and non-profit): it stays where it was first listed.
      if (prev.collection !== r.collection) { out.skipped++; continue; }
      // Never un-hide or re-verify: only the registry's facts are refreshed.
      await db.directoryRecord.update({ where: { id: prev.id }, data });
      out.updated++;
      continue;
    }
    const dup = await db.directoryRecord.findFirst({
      where: { collection: r.collection, NOT: { source }, OR: [...(host ? [{ host }] : []), { name: { equals: r.name, mode: "insensitive" } }] },
      select: { id: true },
    });
    if (dup) { out.skipped++; continue; }
    try {
      await db.directoryRecord.create({ data: { ...data, collection: r.collection, slug: await freeSlug(r.collection, r.name, r.sourceId), source, sourceId: r.sourceId, verification: "SOURCE_LISTED" } });
      out.added++;
    } catch {
      out.skipped++; // a race on the slug or id: the next run picks it up
    }
  }
  return out;
}

// ── Searching ───────────────────────────────────────────────────────────────

export function whereFor(q: DirQuery): Prisma.DirectoryRecordWhereInput {
  const and: Prisma.DirectoryRecordWhereInput[] = [VISIBLE];
  if (q.dir) and.push({ collection: q.dir });
  if (q.category) and.push({ category: q.category });
  if (q.country) and.push({ country: q.country });
  if (q.source) and.push({ source: q.source });
  if (q.premium) and.push({ hasPremium: true });
  if (q.layers?.length) and.push({ OR: layerWhere(q.layers) });
  if (q.city) and.push({ city: q.city });
  if (q.q) {
    for (const word of q.q.split(/\s+/).filter(Boolean).slice(0, 6)) {
      and.push({ OR: [{ name: { contains: word, mode: "insensitive" } }, { summary: { contains: word, mode: "insensitive" } }, { city: { contains: word, mode: "insensitive" } }, { category: { contains: word, mode: "insensitive" } }] });
    }
  }
  return { AND: and };
}

function orderFor(q: DirQuery): Prisma.DirectoryRecordOrderByWithRelationInput[] {
  if (q.sort === "name") return [{ name: "asc" }];
  if (q.sort === "newest") return [{ createdAt: "desc" }, { name: "asc" }];
  if (q.sort === "country") return [{ country: "asc" }, { name: "asc" }];
  // Relevance: hand-curated entries first, then the rest by name.
  return [{ source: "asc" }, { name: "asc" }];
}

export async function searchRecords(q: DirQuery): Promise<DirSearchResult> {
  await ensureStarters();
  try {
    const where = whereFor(q);
    const [rows, total] = await Promise.all([
      db.directoryRecord.findMany({ where, orderBy: orderFor(q), skip: (q.page - 1) * DIR_PAGE_SIZE, take: DIR_PAGE_SIZE }),
      db.directoryRecord.count({ where }),
    ]);
    return { items: rows.map(toPublic), total, page: q.page, pages: Math.max(1, Math.ceil(total / DIR_PAGE_SIZE)) };
  } catch (e) {
    console.error("[directories] search failed; showing curated entries", e);
    const all = staticRecords().filter((r) => (!q.dir || r.collection === q.dir) && (!q.category || r.category === q.category) && (!q.country || r.country === q.country));
    return { items: all.slice((q.page - 1) * DIR_PAGE_SIZE, q.page * DIR_PAGE_SIZE), total: all.length, page: q.page, pages: Math.max(1, Math.ceil(all.length / DIR_PAGE_SIZE)) };
  }
}

/**
 * Results per country for the search in view, ignoring only its own country
 * filter, so the map always matches the list: the counts add up to the number
 * of results (international bodies, which have no single country, are counted
 * separately).
 */
export async function countryCountsFor(q: DirQuery): Promise<{ counts: Record<string, number>; international: number; total: number }> {
  try {
    const rows = await db.directoryRecord.groupBy({ by: ["country"], where: whereFor({ ...q, country: null }), _count: { _all: true } });
    const counts: Record<string, number> = {};
    let international = 0, total = 0;
    for (const r of rows) {
      total += r._count._all;
      if (/^[A-Z]{2}$/.test(r.country) && r.country !== "EU") counts[r.country] = r._count._all;
      else international += r._count._all;
    }
    return { counts, international, total };
  } catch {
    return { counts: {}, international: 0, total: 0 };
  }
}

export interface DirStats {
  total: number;
  byCollection: Record<string, number>;
  byCategory: Record<string, number>;
  countries: [string, number][];
  sources: Record<string, number>;
  withPremium: number;
}

/** Counts for the hub or one directory's page. */
export async function directoryStats(dir: string | null): Promise<DirStats> {
  await ensureStarters();
  const base: Prisma.DirectoryRecordWhereInput = dir ? { ...VISIBLE, collection: dir } : VISIBLE;
  try {
    const [byCollection, byCategory, byCountry, bySource, withPremium] = await Promise.all([
      db.directoryRecord.groupBy({ by: ["collection"], where: VISIBLE, _count: { _all: true } }),
      db.directoryRecord.groupBy({ by: ["category"], where: base, _count: { _all: true } }),
      db.directoryRecord.groupBy({ by: ["country"], where: base, _count: { _all: true } }),
      db.directoryRecord.groupBy({ by: ["source"], where: base, _count: { _all: true } }),
      db.directoryRecord.count({ where: { ...base, hasPremium: true } }),
    ]);
    const bc = Object.fromEntries(DIRECTORY_COLLECTIONS.map((c) => [c.key, 0]));
    for (const r of byCollection) bc[r.collection] = r._count._all;
    return {
      total: dir ? bc[dir] ?? 0 : Object.values(bc).reduce((a, b) => a + b, 0),
      byCollection: bc,
      byCategory: Object.fromEntries(byCategory.map((r) => [r.category, r._count._all])),
      countries: byCountry.map((r): [string, number] => [r.country, r._count._all]).sort((a, b) => b[1] - a[1]),
      sources: Object.fromEntries(bySource.map((r) => [r.source, r._count._all])),
      withPremium,
    };
  } catch (e) {
    console.error("[directories] stats failed", e);
    const all = staticRecords();
    const bc = Object.fromEntries(DIRECTORY_COLLECTIONS.map((c) => [c.key, all.filter((r) => r.collection === c.key).length]));
    const mine = dir ? all.filter((r) => r.collection === dir) : all;
    const count = (k: (r: PublicRecord) => string) => mine.reduce<Record<string, number>>((m, r) => ((m[k(r)] = (m[k(r)] ?? 0) + 1), m), {});
    return { total: mine.length, byCollection: bc, byCategory: count((r) => r.category), countries: Object.entries(count((r) => r.country)).sort((a, b) => b[1] - a[1]), sources: { CURATED: mine.length }, withPremium: 0 };
  }
}

/** Filter option lists for the explorer, from the counts of the directory in view (or all of them). */
export function filterOptionsFor(stats: DirStats, dir: string | null) {
  const c = dir ? DIRECTORY_COLLECTIONS.find((x) => x.key === dir) : undefined;
  const order = c ? [...c.categories] : [];
  const categories = Object.entries(stats.byCategory).sort((a, b) => {
    const ia = order.indexOf(a[0]), ib = order.indexOf(b[0]);
    if (ia !== -1 || ib !== -1) return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
    return a[0].localeCompare(b[0], "en");
  });
  return {
    directories: DIRECTORY_COLLECTIONS.map((x): [string, string] => [x.key, x.title]),
    categories,
    countries: stats.countries.map(([k, n]): [string, string, number] => [k, countryName(k), n]).sort((a, b) => a[1].localeCompare(b[1], "en")),
    sources: DIR_SOURCES.filter((s) => stats.sources[s]).map((s): [string, number] => [s, stats.sources[s]]),
    withPremium: stats.withPremium,
  };
}

export async function findRecord(collection: string, slug: string): Promise<PublicRecord | null> {
  await ensureStarters();
  try {
    const r = await db.directoryRecord.findUnique({ where: { collection_slug: { collection, slug } } });
    return r && !r.hidden ? toPublic(r) : null;
  } catch {
    return staticRecords().find((r) => r.collection === collection && r.slug === slug) ?? null;
  }
}

export async function relatedRecords(r: PublicRecord, n = 3): Promise<PublicRecord[]> {
  try {
    const rows = await db.directoryRecord.findMany({
      where: { ...VISIBLE, collection: r.collection, category: r.category, NOT: { id: r.id } },
      orderBy: [{ source: "asc" }, { name: "asc" }],
      take: n,
    });
    return rows.map(toPublic);
  } catch {
    return [];
  }
}

/** Every visible entry's address, for the sitemap. */
export async function sitemapRecords(limit = 40_000): Promise<{ collection: string; slug: string; updatedAt: Date }[]> {
  await ensureStarters();
  return db.directoryRecord.findMany({ where: VISIBLE, select: { collection: true, slug: true, updatedAt: true }, orderBy: [{ source: "asc" }, { name: "asc" }], take: limit }).catch(() => []);
}
