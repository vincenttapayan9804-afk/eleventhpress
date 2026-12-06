/**
 * Layers, regions and metrics for the Global Intelligence Map (/directories/map).
 *
 * Every layer is a fixed set of directory records (a collection, optionally
 * narrowed to some categories), so its counts always add up to real listings.
 * Layers never overlap, so ticking several of them never counts a listing twice.
 *
 * Everything the map shows measures this directory's coverage. It never claims
 * that a country lacks real institutions or research capacity.
 */

export interface MapLayer {
  key: string;
  label: string;
  short: string;
  /** Matching records: a collection, and optionally only some of its categories. */
  match: { collection: string; categories?: readonly string[] }[];
}

export const MAP_LAYERS: readonly MapLayer[] = [
  { key: "universities", label: "Universities and educational institutions", short: "Universities", match: [{ collection: "organizations", categories: ["Universities"] }] },
  { key: "research", label: "Research centres and laboratories", short: "Research centres", match: [{ collection: "research-centers" }, { collection: "organizations", categories: ["Research institutes"] }] },
  { key: "publishers", label: "Academic journals and publishers", short: "Journals & publishers", match: [{ collection: "journals-publishers" }] },
  { key: "repositories", label: "Repositories, datasets and knowledge resources", short: "Repositories & data", match: [{ collection: "repositories" }, { collection: "datasets" }, { collection: "ip-innovation" }] },
  { key: "ngos", label: "NGOs and foundations", short: "NGOs & foundations", match: [{ collection: "ngos-foundations" }, { collection: "organizations", categories: ["NGOs", "Foundations", "Development organizations"] }] },
  { key: "government", label: "Government and international institutions", short: "Government & intl.", match: [{ collection: "organizations", categories: ["Government agencies", "International institutions"] }] },
  { key: "think-tanks", label: "Think tanks and policy institutes", short: "Think tanks", match: [{ collection: "think-tanks" }, { collection: "organizations", categories: ["Think tanks"] }] },
  { key: "associations", label: "Professional associations and societies", short: "Associations", match: [{ collection: "associations" }] },
  { key: "innovation", label: "Startups, accelerators and innovation centres", short: "Innovation", match: [{ collection: "accelerators" }] },
  { key: "investors", label: "Venture capital and investors", short: "Investors", match: [{ collection: "investors" }] },
  { key: "technology", label: "AI, technology and service providers", short: "Technology", match: [{ collection: "ai-tools" }, { collection: "enterprise-software" }, { collection: "research-tools" }, { collection: "service-providers" }] },
  { key: "infrastructure", label: "Research infrastructure", short: "Infrastructure", match: [{ collection: "infrastructure" }] },
];

export const LAYER_KEYS = MAP_LAYERS.map((l) => l.key);

/** The layer a record belongs to, or "other" when no layer claims it. */
export function layerOf(collection: string, category: string): string {
  for (const l of MAP_LAYERS) {
    for (const m of l.match) {
      if (m.collection === collection && (!m.categories || m.categories.includes(category))) return l.key;
    }
  }
  return "other";
}

/** Prisma-style filters for a set of layers (an empty list means every layer). */
export function layerWhere(keys: readonly string[]): { collection: string; category?: { in: string[] } }[] {
  const pick = keys.length ? MAP_LAYERS.filter((l) => keys.includes(l.key)) : MAP_LAYERS;
  return pick.flatMap((l) => l.match.map((m) => ({ collection: m.collection, ...(m.categories ? { category: { in: [...m.categories] } } : {}) })));
}

/** Layers that count as "research" for the research-activity bubbles. */
export const RESEARCH_LAYERS = ["research", "repositories", "infrastructure", "publishers"] as const;

export interface MapEdge { a: string; b: string; la: string; lb: string; n: number }

/** Links between countries for the chosen layers: those with at least one end in a chosen layer, added up per pair of countries. */
export function edgesFor(edges: MapEdge[], layers: string[]): { a: string; b: string; n: number }[] {
  const m = new Map<string, { a: string; b: string; n: number }>();
  for (const e of edges) {
    if (layers.length && !layers.includes(e.la) && !layers.includes(e.lb)) continue;
    const k = `${e.a}|${e.b}`;
    const x = m.get(k);
    if (x) x.n += e.n; else m.set(k, { a: e.a, b: e.b, n: e.n });
  }
  return [...m.values()].sort((x, y) => y.n - x.n);
}

// ── Regions (UN M49 groupings) ──────────────────────────────────────────────

export const CONTINENTS = ["Africa", "Americas", "Asia", "Europe", "Oceania"] as const;
export type Continent = (typeof CONTINENTS)[number];

const SUBREGIONS: Record<string, [Continent, string]> = {
  "Northern Africa": ["Africa", "DZ EG LY MA SD TN EH"],
  "Eastern Africa": ["Africa", "BI KM DJ ER ET KE MG MW MU YT MZ RE RW SC SO SS UG TZ ZM ZW IO TF"],
  "Middle Africa": ["Africa", "AO CM CF TD CG CD GQ GA ST"],
  "Southern Africa": ["Africa", "BW SZ LS NA ZA"],
  "Western Africa": ["Africa", "BJ BF CV CI GM GH GN GW LR ML MR NE NG SH SN SL TG"],
  Caribbean: ["Americas", "AI AG AW BS BB BQ VG KY CU CW DM DO GD GP HT JM MQ MS PR BL KN LC MF VC SX TT TC VI"],
  "Central America": ["Americas", "BZ CR SV GT HN MX NI PA"],
  "South America": ["Americas", "AR BO BV BR CL CO EC FK GF GY PY PE GS SR UY VE"],
  "Northern America": ["Americas", "BM CA GL PM US"],
  "Central Asia": ["Asia", "KZ KG TJ TM UZ"],
  "Eastern Asia": ["Asia", "CN HK MO KP JP MN KR TW"],
  "South-eastern Asia": ["Asia", "BN KH ID LA MY MM PH SG TH TL VN"],
  "Southern Asia": ["Asia", "AF BD BT IN IR MV NP PK LK"],
  "Western Asia": ["Asia", "AM AZ BH CY GE IQ IL JO KW LB OM QA SA PS SY TR AE YE"],
  "Eastern Europe": ["Europe", "BY BG CZ HU PL MD RO RU SK UA"],
  "Northern Europe": ["Europe", "AX DK EE FO FI GG IS IE IM JE LV LT NO SJ SE GB"],
  "Southern Europe": ["Europe", "AL AD BA HR GI GR VA IT MT ME MK PT SM RS SI ES XK"],
  "Western Europe": ["Europe", "AT BE FR DE LI LU MC NL CH"],
  "Australia and New Zealand": ["Oceania", "AU NZ NF CX CC HM"],
  Melanesia: ["Oceania", "FJ NC PG SB VU"],
  Micronesia: ["Oceania", "GU KI MH FM NR MP PW UM"],
  Polynesia: ["Oceania", "AS CK PF NU PN WS TK TO TV WF"],
};

const REGION_OF: Record<string, { continent: Continent; subregion: string }> = {};
for (const [sub, [continent, codes]] of Object.entries(SUBREGIONS)) {
  for (const c of codes.split(" ")) REGION_OF[c] = { continent, subregion: sub };
}

export function regionOf(code: string): { continent: Continent; subregion: string } | null {
  return REGION_OF[code] ?? null;
}

export const SUBREGIONS_BY_CONTINENT: Record<Continent, string[]> = Object.fromEntries(
  CONTINENTS.map((c) => [c, Object.entries(SUBREGIONS).filter(([, [k]]) => k === c).map(([s]) => s)]),
) as Record<Continent, string[]>;

/**
 * Approximate centres [longitude, latitude] for small countries and territories
 * that are too small to be drawn on the world outline, so they still get a bubble.
 */
export const SMALL_COUNTRY_CENTRES: Record<string, [number, number]> = {
  SG: [103.82, 1.35], HK: [114.17, 22.32], MO: [113.54, 22.2], BH: [50.56, 26.07], MT: [14.4, 35.9], MU: [57.55, -20.35],
  BB: [-59.54, 13.19], AD: [1.52, 42.51], LI: [9.55, 47.17], MC: [7.42, 43.74], SM: [12.46, 43.94], VA: [12.45, 41.9],
  MV: [73.22, 3.2], SC: [55.49, -4.68], CV: [-23.6, 15.1], KM: [43.87, -11.88], ST: [6.61, 0.19], WS: [-172.1, -13.76],
  TO: [-175.2, -21.18], KI: [-157.36, 1.87], FM: [158.22, 6.89], MH: [171.18, 7.13], PW: [134.58, 7.51], NR: [166.93, -0.52],
  TV: [179.2, -8.52], AG: [-61.8, 17.06], DM: [-61.37, 15.41], GD: [-61.68, 12.12], KN: [-62.78, 17.36], LC: [-60.98, 13.91],
  VC: [-61.2, 13.25], BS: [-77.4, 25.03], AW: [-69.97, 12.52], CW: [-68.99, 12.17], BM: [-64.75, 32.3], KY: [-81.25, 19.31],
  GU: [144.79, 13.44], PF: [-149.4, -17.68], RE: [55.54, -21.12], GP: [-61.55, 16.27], MQ: [-61.02, 14.64], GF: [-53.13, 3.93],
  YT: [45.17, -12.83], FO: [-6.91, 61.89], IM: [-4.55, 54.24], JE: [-2.13, 49.21], GG: [-2.59, 49.45], GI: [-5.35, 36.14],
  LU: [6.13, 49.82], CY: [33.43, 35.13], BN: [114.73, 4.54], TT: [-61.22, 10.69], PS: [35.23, 31.95], QA: [51.18, 25.35],
};

// ── Metrics for the bubble view ─────────────────────────────────────────────

export const BUBBLE_METRICS = [
  { key: "listings", label: "Listings in the selected layers", note: "Organisations and resources listed in this directory, by the country they are based in." },
  { key: "research", label: "Research organisations and resources", note: "Research centres, repositories and data, journals and infrastructure listed here." },
  { key: "opportunities", label: "Country-specific opportunities", note: "Opportunities whose organisers limit eligibility to named countries. Worldwide opportunities are counted separately." },
  { key: "cities", label: "Cities (where coordinates are known)", note: "Organisations grouped by city, using coordinates from ROR (GeoNames, CC BY 4.0). Only records with coordinates are shown." },
] as const;
export type BubbleMetric = (typeof BUBBLE_METRICS)[number]["key"];

export const RELATION_LABEL: Record<string, string> = {
  parent: "Parent organisation",
  child: "Part of this organisation",
  related: "Related organisation",
  successor: "Successor",
  predecessor: "Predecessor",
};

// ── International bodies ────────────────────────────────────────────────────

/**
 * International bodies get their own place on the map instead of being left
 * off it. A record counts as international when its registry gives no single
 * country (INTL or EU), or when its category is international by nature.
 */
export const INTERNATIONAL_GROUPS = [
  { key: "multilateral", label: "Multilateral organisations" },
  { key: "development", label: "International development agencies" },
  { key: "networks", label: "Global research networks and resources" },
  { key: "associations", label: "International associations" },
  { key: "transnational", label: "Other transnational bodies" },
] as const;

/** Categories that are international by nature, wherever the headquarters is. */
export const INTERNATIONAL_CATEGORIES: Record<string, string> = {
  "International institutions": "multilateral",
  "Development organizations": "development",
  "Development finance organizations": "development",
  "International associations": "associations",
};

const NETWORK_COLLECTIONS = new Set(["repositories", "datasets", "infrastructure", "research-tools", "research-centers", "journals-publishers", "ip-innovation"]);

export function internationalGroupOf(collection: string, category: string, country: string): string | null {
  const byCategory = INTERNATIONAL_CATEGORIES[category];
  if (byCategory) return byCategory;
  if (country !== "INTL" && country !== "EU") return null;
  if (collection === "associations") return "associations";
  if (NETWORK_COLLECTIONS.has(collection)) return "networks";
  return "transnational";
}
