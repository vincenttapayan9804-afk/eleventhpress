/**
 * Independently sourced, real-world indicators for the Global Intelligence Map,
 * read from the World Bank's official Indicators API (World Development
 * Indicators, licensed CC BY 4.0). Shown apart from our listing counts, so
 * the map never suggests that more listings means more real-world capacity.
 *
 * Read once a day per indicator; if the API cannot be reached, the panel says
 * so and shows nothing rather than an old or guessed value.
 */

export const WORLD_INDICATORS = [
  { key: "SP.POP.TOTL", label: "Population", unit: "people", digits: 0 },
  { key: "NY.GDP.PCAP.CD", label: "GDP per person", unit: "current US$", digits: 0 },
  { key: "GB.XPD.RSDV.GD.ZS", label: "Research and development spending", unit: "% of GDP", digits: 2 },
  { key: "SP.POP.SCIE.RD.P6", label: "Researchers in R&D", unit: "per million people", digits: 0 },
  { key: "SE.TER.ENRR", label: "Tertiary education enrolment", unit: "% gross", digits: 1 },
  { key: "IP.JRN.ARTC.SC", label: "Scientific and technical journal articles", unit: "articles a year", digits: 0 },
] as const;

export type IndicatorKey = (typeof WORLD_INDICATORS)[number]["key"];
export interface IndicatorValue { value: number; year: string }
export interface WorldIndicators {
  /** country code → indicator key → latest value */
  byCountry: Record<string, Partial<Record<IndicatorKey, IndicatorValue>>>;
  available: boolean;
  source: string;
  licence: string;
  sourceUrl: string;
}

const SOURCE = {
  source: "World Bank, World Development Indicators",
  licence: "CC BY 4.0",
  sourceUrl: "https://data.worldbank.org/",
};

interface WbRow { country?: { id?: string }; date?: string; value?: number | null }

/** Parses one World Bank API response ([meta, rows]) into code → value. */
export function parseWorldBank(json: unknown): Record<string, IndicatorValue> {
  const out: Record<string, IndicatorValue> = {};
  const rows = Array.isArray(json) && Array.isArray(json[1]) ? (json[1] as WbRow[]) : [];
  for (const r of rows) {
    const code = r.country?.id;
    if (!code || !/^[A-Z]{2}$/.test(code) || typeof r.value !== "number" || !Number.isFinite(r.value)) continue;
    out[code] = { value: r.value, year: String(r.date ?? "") };
  }
  return out;
}

let memo: { at: number; value: WorldIndicators } | null = null;

export async function worldIndicators(): Promise<WorldIndicators> {
  if (memo && Date.now() - memo.at < 6 * 3600_000) return memo.value;
  const byCountry: WorldIndicators["byCountry"] = {};
  let ok = 0;
  await Promise.all(
    WORLD_INDICATORS.map(async (ind) => {
      try {
        const res = await fetch(`https://api.worldbank.org/v2/country/all/indicator/${ind.key}?format=json&mrnev=1&per_page=400`, {
          headers: { "User-Agent": "directory-sync/1.0", Accept: "application/json" },
          signal: AbortSignal.timeout(8000),
          next: { revalidate: 86400 },
        });
        if (!res.ok) return;
        const values = parseWorldBank(await res.json());
        if (!Object.keys(values).length) return;
        ok++;
        for (const [code, v] of Object.entries(values)) (byCountry[code] ??= {})[ind.key] = v;
      } catch {
        /* unreachable: shown as unavailable */
      }
    }),
  );
  const value: WorldIndicators = { byCountry, available: ok > 0, ...SOURCE };
  // Keep a failed read only briefly, so the next visit tries again.
  memo = { at: ok > 0 ? Date.now() : Date.now() - 6 * 3600_000 + 5 * 60_000, value };
  return value;
}
