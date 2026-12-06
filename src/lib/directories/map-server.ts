/**
 * Data for the Global Intelligence Map (/directories/map).
 *
 * Everything here is counted from the directory's own records: listings by
 * country and layer, coverage (how complete our records are), city
 * coordinates and relationships as ROR documents them, and opportunities
 * whose organisers name eligible countries. Nothing is estimated or invented.
 */
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { DIR_SOURCES } from "./query";
import { INTERNATIONAL_CATEGORIES, MAP_LAYERS, internationalGroupOf, layerOf, layerWhere, regionOf, type MapEdge } from "./map-layers";
import { countryName } from "./country";

export interface MapFilters {
  source: string | null;
  premium: boolean;
  verification: string | null;
  /** Only records refreshed from their source within this many days. */
  freshDays: number | null;
}

export const NO_FILTERS: MapFilters = { source: null, premium: false, verification: null, freshDays: null };
const VERIFICATIONS = ["VERIFIED", "SOURCE_LISTED", "COMMUNITY"];

export function parseMapFilters(sp: URLSearchParams | Record<string, string | undefined>): MapFilters {
  const get = (k: string) => (sp instanceof URLSearchParams ? sp.get(k) : sp[k]) ?? null;
  const source = get("source");
  const verification = get("verification");
  const fresh = Number(get("fresh"));
  return {
    source: source && (DIR_SOURCES as readonly string[]).includes(source) ? source : null,
    premium: get("premium") === "1",
    verification: verification && VERIFICATIONS.includes(verification) ? verification : null,
    freshDays: [30, 90, 365].includes(fresh) ? fresh : null,
  };
}

export function parseLayers(v: string | null | undefined): string[] {
  if (!v) return [];
  const keys = new Set(MAP_LAYERS.map((l) => l.key));
  return [...new Set(v.split(","))].filter((k) => keys.has(k));
}

function filterSql(f: MapFilters, alias = ""): Prisma.Sql {
  const a = alias ? `${alias}.` : "";
  const parts: Prisma.Sql[] = [Prisma.raw(`${a}hidden = false`)];
  if (f.source) parts.push(Prisma.sql`${Prisma.raw(`${a}source`)} = ${f.source}`);
  if (f.premium) parts.push(Prisma.raw(`${a}"hasPremium" = true`));
  if (f.verification) parts.push(Prisma.sql`${Prisma.raw(`${a}verification`)} = ${f.verification}`);
  if (f.freshDays) parts.push(Prisma.sql`${Prisma.raw(`${a}"lastSyncedAt"`)} > now() - (${f.freshDays} * interval '1 day')`);
  return Prisma.join(parts, " AND ");
}

function layerSql(layers: string[], alias = ""): Prisma.Sql {
  if (!layers.length) return Prisma.raw("true");
  const a = alias ? `${alias}.` : "";
  const ors = layerWhere(layers).map((w) =>
    w.category ? Prisma.sql`(${Prisma.raw(`${a}collection`)} = ${w.collection} AND ${Prisma.raw(`${a}category`)} IN (${Prisma.join(w.category.in)}))` : Prisma.sql`${Prisma.raw(`${a}collection`)} = ${w.collection}`,
  );
  return Prisma.sql`(${Prisma.join(ors, " OR ")})`;
}

// ── Overview: every country, every layer ───────────────────────────────────

export interface CountryRow {
  code: string;
  name: string;
  continent: string | null;
  subregion: string | null;
  /** Listings per layer key. */
  layers: Record<string, number>;
  total: number;
  withCity: number;
  withPremium: number;
  withCoordinates: number;
  verified: number;
  /** Curated by hand from the organisation's own site (the rest come from official open registries). */
  curated: number;
  /** Most recent refresh from the source, as an ISO date. */
  lastRefreshed: string | null;
  opportunities: number;
}

export interface MapOverview {
  generatedAt: string;
  countries: CountryRow[];
  /** International bodies and EU-level records, which have no single country. */
  international: number;
  layerTotals: Record<string, number>;
  total: number;
  worldwideOpportunities: number;
  /** Documented relationships between listed organisations in different countries, with the layer at each end (la for country a). */
  edges: MapEdge[];
  relationships: { total: number; betweenListed: number; international: number };
  history: { month: string; added: number }[];
}

const cache = new Map<string, { at: number; value: unknown }>();
async function cached<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return hit.value as T;
  const value = await load();
  cache.set(key, { at: Date.now(), value });
  if (cache.size > 200) cache.delete(cache.keys().next().value!);
  return value;
}

const OPEN_OPP = Prisma.sql`"publishState" = 'PUBLISHED' AND ("closesAt" IS NULL OR "closesAt" > now() OR rolling = true)`;

export function mapOverview(f: MapFilters = NO_FILTERS): Promise<MapOverview> {
  return cached(`overview:${JSON.stringify(f)}`, 5 * 60_000, async () => {
    const where = filterSql(f);
    const [rows, opps, edgeRows, relTotals, history] = await Promise.all([
      db.$queryRaw<{ country: string; collection: string; category: string; n: number; city: number; premium: number; geo: number; verified: number; curated: number; last: Date | null }[]>`
        SELECT country, collection, category, count(*)::int AS n, count(city)::int AS city,
               count(*) FILTER (WHERE "hasPremium")::int AS premium,
               count(*) FILTER (WHERE details ? 'geo')::int AS geo,
               count(*) FILTER (WHERE verification = 'VERIFIED')::int AS verified,
               count(*) FILTER (WHERE source = 'CURATED')::int AS curated, max("lastSyncedAt") AS last
        FROM "DirectoryRecord" WHERE ${where} GROUP BY 1, 2, 3`,
      db.$queryRaw<{ c: string; n: number }[]>`
        SELECT c, count(*)::int AS n FROM (SELECT unnest("eligibleCountries") AS c FROM "Opportunity" WHERE ${OPEN_OPP}) x GROUP BY 1`,
      // Each pair of organisations once, with the directory (and so the layer) of the organisation on each side.
      db.$queryRaw<{ a: string; b: string; ca: string; ga: string; cb: string; gb: string; n: number }[]>`
        SELECT LEAST(r.country, o.country) AS a, GREATEST(r.country, o.country) AS b,
               CASE WHEN r.country < o.country THEN r.collection ELSE o.collection END AS ca, CASE WHEN r.country < o.country THEN r.category ELSE o.category END AS ga,
               CASE WHEN r.country < o.country THEN o.collection ELSE r.collection END AS cb, CASE WHEN r.country < o.country THEN o.category ELSE r.category END AS gb,
               count(DISTINCT LEAST(r.id, o.id) || GREATEST(r.id, o.id))::int AS n
        FROM "DirectoryRecord" r
        CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(r.details->'links') = 'array' THEN r.details->'links' ELSE '[]'::jsonb END) l
        JOIN "DirectoryRecord" o ON o.source = 'ROR' AND o."sourceId" = l->>'id'
        WHERE r.source = 'ROR' AND ${filterSql(f, "r")} AND ${filterSql(f, "o")} AND r.country <> o.country AND length(r.country) = 2 AND length(o.country) = 2
        GROUP BY 1, 2, 3, 4, 5, 6 ORDER BY 7 DESC LIMIT 4000`,
      db.$queryRaw<{ total: number; listed: number; intl: number }[]>`
        SELECT count(*)::int AS total, count(o.id)::int AS listed, count(o.id) FILTER (WHERE o.country <> r.country)::int AS intl
        FROM "DirectoryRecord" r
        CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(r.details->'links') = 'array' THEN r.details->'links' ELSE '[]'::jsonb END) l
        LEFT JOIN "DirectoryRecord" o ON o.source = 'ROR' AND o."sourceId" = l->>'id' AND ${filterSql(f, "o")}
        WHERE r.source = 'ROR' AND ${filterSql(f, "r")}`,
      db.$queryRaw<{ month: Date; n: number }[]>`
        SELECT date_trunc('month', "createdAt") AS month, count(*)::int AS n FROM "DirectoryRecord" WHERE ${where} GROUP BY 1 ORDER BY 1`,
    ]);

    const byCountry = new Map<string, CountryRow>();
    const layerTotals: Record<string, number> = {};
    let international = 0;
    let total = 0;
    for (const r of rows) {
      const layer = layerOf(r.collection, r.category);
      if (layer === "other") continue;
      total += r.n;
      layerTotals[layer] = (layerTotals[layer] ?? 0) + r.n;
      if (!/^[A-Z]{2}$/.test(r.country) || r.country === "EU") { international += r.n; continue; }
      let c = byCountry.get(r.country);
      if (!c) {
        const reg = regionOf(r.country);
        c = { code: r.country, name: countryName(r.country), continent: reg?.continent ?? null, subregion: reg?.subregion ?? null, layers: {}, total: 0, withCity: 0, withPremium: 0, withCoordinates: 0, verified: 0, curated: 0, lastRefreshed: null, opportunities: 0 };
        byCountry.set(r.country, c);
      }
      c.layers[layer] = (c.layers[layer] ?? 0) + r.n;
      c.total += r.n;
      c.withCity += r.city;
      c.withPremium += r.premium;
      c.withCoordinates += r.geo;
      c.verified += r.verified;
      c.curated += r.curated;
      const last = r.last ? r.last.toISOString() : null;
      if (last && (!c.lastRefreshed || last > c.lastRefreshed)) c.lastRefreshed = last;
    }
    let worldwideOpportunities = 0;
    for (const o of opps) {
      if (o.c === "WORLDWIDE") { worldwideOpportunities = o.n; continue; }
      if (!/^[A-Z]{2}$/.test(o.c)) continue;
      let c = byCountry.get(o.c);
      if (!c) {
        const reg = regionOf(o.c);
        c = { code: o.c, name: countryName(o.c), continent: reg?.continent ?? null, subregion: reg?.subregion ?? null, layers: {}, total: 0, withCity: 0, withPremium: 0, withCoordinates: 0, verified: 0, curated: 0, lastRefreshed: null, opportunities: 0 };
        byCountry.set(o.c, c);
      }
      c.opportunities = o.n;
    }
    const rel = relTotals[0] ?? { total: 0, listed: 0, intl: 0 };
    return {
      generatedAt: new Date().toISOString(),
      countries: [...byCountry.values()].sort((a, b) => b.total - a.total),
      international,
      layerTotals,
      total,
      worldwideOpportunities,
      edges: (() => {
        const m = new Map<string, MapEdge>();
        for (const e of edgeRows) {
          const la = layerOf(e.ca, e.ga), lb = layerOf(e.cb, e.gb);
          const k = `${e.a}|${e.b}|${la}|${lb}`;
          const x = m.get(k);
          if (x) x.n += e.n; else m.set(k, { a: e.a, b: e.b, la, lb, n: e.n });
        }
        return [...m.values()];
      })(),
      relationships: { total: rel.total, betweenListed: rel.listed, international: rel.intl },
      history: history.map((h) => ({ month: h.month.toISOString().slice(0, 7), added: h.n })),
    };
  });
}

// ── City points (records with coordinates) ─────────────────────────────────

export interface CityPoint { country: string; city: string; lat: number; lng: number; n: number }

export function cityPoints(layers: string[], f: MapFilters = NO_FILTERS): Promise<CityPoint[]> {
  return cached(`points:${layers.join(",")}:${JSON.stringify(f)}`, 10 * 60_000, () =>
    db.$queryRaw<CityPoint[]>`
      SELECT country, coalesce(city, '') AS city,
             round(avg((details->'geo'->>'lat')::float)::numeric, 3)::float AS lat,
             round(avg((details->'geo'->>'lng')::float)::numeric, 3)::float AS lng,
             count(*)::int AS n
      FROM "DirectoryRecord"
      WHERE ${filterSql(f)} AND ${layerSql(layers)} AND details ? 'geo'
      GROUP BY 1, 2 ORDER BY 5 DESC LIMIT 2500`,
  );
}

// ── One country in depth ───────────────────────────────────────────────────

export interface EntityRow { collection: string; slug: string; name: string; category: string; city: string | null; source: string; layer: string; premium: boolean; verification: string }
export interface RelationRow { from: { name: string; collection: string; slug: string }; type: string; to: { name: string; country: string | null; collection: string | null; slug: string | null } }

export interface CountryIntel {
  code: string;
  name: string;
  continent: string | null;
  subregion: string | null;
  entities: Record<string, EntityRow[]>;
  cities: { city: string; n: number }[];
  regions: { region: string; n: number }[];
  sources: { source: string; n: number }[];
  history: { month: string; added: number }[];
  lastRefreshed: string | null;
  opportunities: { slug: string; title: string; organiser: string; area: string; closesAt: string | null; rolling: boolean }[];
  opportunityCount: number;
  relations: RelationRow[];
  relationCounts: { total: number; domestic: number; international: number; unlisted: number; byType: Record<string, number> };
  partnerCountries: { code: string; name: string; n: number }[];
}

export function countryIntel(code: string, layers: string[], f: MapFilters = NO_FILTERS): Promise<CountryIntel> {
  return cached(`country:${code}:${layers.join(",")}:${JSON.stringify(f)}`, 5 * 60_000, async () => {
    const where = Prisma.sql`${filterSql(f)} AND ${layerSql(layers)} AND country = ${code}`;
    const [ents, cities, regions, sources, history, last, opps, oppCount, rels] = await Promise.all([
      db.$queryRaw<(Omit<EntityRow, "layer" | "premium"> & { hasPremium: boolean })[]>`
        SELECT collection, slug, name, category, city, source, "hasPremium", verification FROM (
          SELECT *, row_number() OVER (PARTITION BY collection, category ORDER BY (verification = 'VERIFIED') DESC, "hasPremium" DESC, (details ? 'links') DESC, name) AS rn
          FROM "DirectoryRecord" WHERE ${where}
        ) x WHERE rn <= 8`,
      db.$queryRaw<{ city: string; n: number }[]>`SELECT city, count(*)::int AS n FROM "DirectoryRecord" WHERE ${where} AND city IS NOT NULL GROUP BY 1 ORDER BY 2 DESC LIMIT 12`,
      db.$queryRaw<{ region: string; n: number }[]>`SELECT details->'geo'->>'region' AS region, count(*)::int AS n FROM "DirectoryRecord" WHERE ${where} AND details->'geo' ? 'region' GROUP BY 1 ORDER BY 2 DESC LIMIT 10`,
      db.$queryRaw<{ source: string; n: number }[]>`SELECT source, count(*)::int AS n FROM "DirectoryRecord" WHERE ${where} GROUP BY 1 ORDER BY 2 DESC`,
      db.$queryRaw<{ month: Date; n: number }[]>`SELECT date_trunc('month', "createdAt") AS month, count(*)::int AS n FROM "DirectoryRecord" WHERE ${where} GROUP BY 1 ORDER BY 1`,
      db.$queryRaw<{ at: Date | null }[]>`SELECT max("lastSyncedAt") AS at FROM "DirectoryRecord" WHERE ${where}`,
      db.$queryRaw<{ slug: string; title: string; organiserName: string; area: string; closesAt: Date | null; rolling: boolean }[]>`
        SELECT slug, title, "organiserName", area, "closesAt", rolling FROM "Opportunity" WHERE ${OPEN_OPP} AND ${code} = ANY("eligibleCountries")
        ORDER BY "closesAt" ASC NULLS LAST LIMIT 12`,
      db.$queryRaw<{ n: number }[]>`SELECT count(*)::int AS n FROM "Opportunity" WHERE ${OPEN_OPP} AND ${code} = ANY("eligibleCountries")`,
      db.$queryRaw<{ fname: string; fcol: string; fslug: string; type: string; tname: string; tcountry: string | null; tcol: string | null; tslug: string | null }[]>`
        SELECT r.name AS fname, r.collection AS fcol, r.slug AS fslug, l->>'type' AS type, coalesce(o.name, l->>'name') AS tname,
               o.country AS tcountry, o.collection AS tcol, o.slug AS tslug
        FROM "DirectoryRecord" r
        CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(r.details->'links') = 'array' THEN r.details->'links' ELSE '[]'::jsonb END) l
        LEFT JOIN "DirectoryRecord" o ON o.source = 'ROR' AND o."sourceId" = l->>'id' AND o.hidden = false
        WHERE r.source = 'ROR' AND ${filterSql(f, "r")} AND r.country = ${code} AND ${layerSql(layers, "r")}
        LIMIT 4000`,
    ]);

    const entities: Record<string, EntityRow[]> = {};
    for (const e of ents) {
      const layer = layerOf(e.collection, e.category);
      if (layer === "other") continue;
      (entities[layer] ??= []).push({ collection: e.collection, slug: e.slug, name: e.name, category: e.category, city: e.city, source: e.source, layer, premium: e.hasPremium, verification: e.verification });
    }
    for (const k of Object.keys(entities)) entities[k] = entities[k].slice(0, 8);

    const byType: Record<string, number> = {};
    const partners = new Map<string, number>();
    let domestic = 0, international = 0, unlisted = 0;
    for (const r of rels) {
      byType[r.type] = (byType[r.type] ?? 0) + 1;
      if (!r.tcountry) unlisted++;
      else if (r.tcountry === code) domestic++;
      else { international++; partners.set(r.tcountry, (partners.get(r.tcountry) ?? 0) + 1); }
    }
    // International links first, then links to other listed organisations, then the rest.
    const rank = (r: (typeof rels)[number]) => (r.tcountry && r.tcountry !== code ? 0 : r.tcountry ? 1 : 2);
    const relations = [...rels].sort((a, b) => rank(a) - rank(b)).slice(0, 40).map((r) => ({
      from: { name: r.fname, collection: r.fcol, slug: r.fslug },
      type: r.type,
      to: { name: r.tname, country: r.tcountry, collection: r.tcol, slug: r.tslug },
    }));
    const reg = regionOf(code);
    return {
      code,
      name: countryName(code),
      continent: reg?.continent ?? null,
      subregion: reg?.subregion ?? null,
      entities,
      cities,
      regions,
      sources,
      history: history.map((h) => ({ month: h.month.toISOString().slice(0, 7), added: h.n })),
      lastRefreshed: last[0]?.at ? last[0].at.toISOString() : null,
      opportunities: opps.map((o) => ({ slug: o.slug, title: o.title, organiser: o.organiserName, area: o.area, closesAt: o.closesAt?.toISOString() ?? null, rolling: o.rolling })),
      opportunityCount: oppCount[0]?.n ?? 0,
      relations,
      relationCounts: { total: rels.length, domestic, international, unlisted, byType },
      partnerCountries: [...partners.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([c, n]) => ({ code: c, name: countryName(c), n })),
    };
  });
}

// ── International bodies ───────────────────────────────────────────────────

export interface InternationalIntel {
  groups: Record<string, { n: number; entities: (EntityRow & { country: string; hq: string | null })[] }>;
  total: number;
  /** Where international bodies that name a country have their headquarters. */
  headquarters: { code: string; name: string; n: number }[];
}

export function internationalIntel(f: MapFilters = NO_FILTERS): Promise<InternationalIntel> {
  return cached(`intl:${JSON.stringify(f)}`, 5 * 60_000, async () => {
    const cats = Object.keys(INTERNATIONAL_CATEGORIES);
    const rows = await db.$queryRaw<{ collection: string; slug: string; name: string; category: string; city: string | null; country: string; source: string; hasPremium: boolean; verification: string }[]>`
      SELECT collection, slug, name, category, city, country, source, "hasPremium", verification FROM "DirectoryRecord"
      WHERE ${filterSql(f)} AND (country IN ('INTL', 'EU') OR category IN (${Prisma.join(cats)}))
      ORDER BY (verification = 'VERIFIED') DESC, "hasPremium" DESC, name LIMIT 5000`;
    const groups: InternationalIntel["groups"] = {};
    const hq = new Map<string, number>();
    let total = 0;
    for (const r of rows) {
      const g = internationalGroupOf(r.collection, r.category, r.country);
      if (!g) continue;
      total++;
      const bucket = (groups[g] ??= { n: 0, entities: [] });
      bucket.n++;
      const named = /^[A-Z]{2}$/.test(r.country) && r.country !== "EU";
      if (named) hq.set(r.country, (hq.get(r.country) ?? 0) + 1);
      if (bucket.entities.length < 10) {
        bucket.entities.push({ collection: r.collection, slug: r.slug, name: r.name, category: r.category, city: r.city, source: r.source, layer: layerOf(r.collection, r.category), premium: r.hasPremium, verification: r.verification, country: r.country, hq: named ? countryName(r.country) : null });
      }
    }
    return { groups, total, headquarters: [...hq.entries()].sort((a, b) => b[1] - a[1]).slice(0, 15).map(([code, n]) => ({ code, name: countryName(code), n })) };
  });
}

// ── Export ─────────────────────────────────────────────────────────────────

export interface ExportRow { name: string; collection: string; category: string; country: string; city: string | null; url: string; source: string; verification: string; slug: string; lastSyncedAt: Date; licence: string | null }

/** Listings for a CSV export: one or more countries, selected layers. Capped so one request stays small. */
export async function exportRows(countries: string[], layers: string[], f: MapFilters = NO_FILTERS, cap = 5000): Promise<ExportRow[]> {
  if (!countries.length) return [];
  return db.$queryRaw<ExportRow[]>`
    SELECT name, collection, category, country, city, url, source, verification, slug, "lastSyncedAt", licence
    FROM "DirectoryRecord" WHERE ${filterSql(f)} AND ${layerSql(layers)} AND country IN (${Prisma.join(countries)})
    ORDER BY country, collection, name LIMIT ${cap}`;
}

export function toCsv(rows: (string | number | null)[][]): string {
  const cell = (v: string | number | null) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // keep spreadsheet apps from running a cell as a formula
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}
