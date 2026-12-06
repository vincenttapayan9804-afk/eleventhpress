import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCurrentTenant } from "@/lib/tenant";
import { resourceBrandFor } from "@/lib/resources/tenant-brand-server";
import { countryIntel, mapOverview, parseLayers, parseMapFilters } from "@/lib/directories/map-server";
import { MAP_LAYERS, RELATION_LABEL } from "@/lib/directories/map-layers";
import { WORLD_INDICATORS, worldIndicators } from "@/lib/directories/world-indicators";
import { SOURCE_LABEL } from "@/lib/directories/source-labels";
import { countryName } from "@/lib/directories/country";
import { PrintButton } from "./print-button";

/** GET /directories/map/report/PH — a printable country report (save it as PDF from the print dialog). */
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ code: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const code = (await params).code.toUpperCase();
  return { title: `${countryName(code)}: country report`, robots: { index: false } };
}

const fmt = (n: number) => n.toLocaleString("en");

export default async function CountryReport({ params, searchParams }: Props) {
  const code = (await params).code.toUpperCase();
  if (!/^[A-Z]{2}$/.test(code)) notFound();
  const raw = await searchParams;
  const sp = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));
  const layers = parseLayers(sp.layers);
  const filters = parseMapFilters(sp);
  const brand = await resourceBrandFor(await getCurrentTenant().catch(() => null));
  const [overview, intel, ind] = await Promise.all([mapOverview(filters), countryIntel(code, layers, filters), worldIndicators()]);
  const row = overview.countries.find((c) => c.code === code);
  const values = overview.countries.map((c) => ({ c: c.code, n: layers.length ? layers.reduce((s, k) => s + (c.layers[k] ?? 0), 0) : c.total })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n);
  const total = values.find((v) => v.c === code)?.n ?? 0;
  const rank = values.findIndex((v) => v.c === code) + 1;
  const vals = ind.byCountry[code] ?? {};
  const today = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  const shownLayers = layers.length ? MAP_LAYERS.filter((l) => layers.includes(l.key)) : MAP_LAYERS;
  const h2 = "mt-8 border-b pb-1 font-display text-lg";

  return (
    <main className="mx-auto max-w-3xl bg-white px-6 py-10 text-[13px] leading-relaxed text-neutral-900 print:px-0 print:py-0">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-neutral-500">{brand.shortName} · Global Intelligence Map</p>
          <h1 className="mt-1 font-display text-3xl">{intel.name}</h1>
          <p className="text-neutral-600">{[intel.subregion, intel.continent].filter(Boolean).join(" · ")} · Country report, {today}</p>
          {layers.length > 0 && <p className="mt-1 text-xs text-neutral-500">Layers: {shownLayers.map((l) => l.short).join(", ")}</p>}
        </div>
        <PrintButton />
      </div>

      <p className="mt-6 rounded border border-neutral-300 p-3 text-xs text-neutral-600">
        Listing counts measure this directory&apos;s coverage only. More listings does not mean a country has more institutions or research capacity. Registry records are read automatically, not checked by hand. Real-world indicators come from the World Bank and are shown separately.
      </p>

      <h2 className={h2}>Directory coverage</h2>
      <table className="mt-2 w-full">
        <tbody>
          <tr><td className="py-0.5 text-neutral-600">Organisations listed</td><td className="text-right tabular-nums">{fmt(total)}</td></tr>
          <tr><td className="py-0.5 text-neutral-600">Rank among countries in the directory</td><td className="text-right tabular-nums">{rank ? `${rank} of ${values.length}` : "—"}</td></tr>
          <tr><td className="py-0.5 text-neutral-600">Opportunities only for applicants from {intel.name}</td><td className="text-right tabular-nums">{fmt(row?.opportunities ?? 0)} (plus {fmt(overview.worldwideOpportunities)} open worldwide)</td></tr>
          <tr><td className="py-0.5 text-neutral-600">Records with a city / coordinates / registry details</td><td className="text-right tabular-nums">{row ? `${fmt(row.withCity)} / ${fmt(row.withCoordinates)} / ${fmt(row.withPremium)}` : "—"}</td></tr>
          <tr><td className="py-0.5 text-neutral-600">Officially verified · curated by hand · from open registries</td><td className="text-right tabular-nums">{row ? `${fmt(row.verified)} · ${fmt(row.curated)} · ${fmt(row.total - row.curated)}` : "—"}</td></tr>
          <tr><td className="py-0.5 text-neutral-600">Last refreshed from source</td><td className="text-right">{intel.lastRefreshed ? intel.lastRefreshed.slice(0, 10) : "—"}</td></tr>
        </tbody>
      </table>

      <h2 className={h2}>Listings by layer</h2>
      <table className="mt-2 w-full">
        <tbody>{shownLayers.map((l) => <tr key={l.key}><td className="py-0.5">{l.label}</td><td className="text-right tabular-nums">{fmt(row?.layers[l.key] ?? 0)}</td></tr>)}</tbody>
      </table>

      <h2 className={h2}>Real-world indicators</h2>
      {!ind.available ? <p className="mt-2 text-neutral-600">The World Bank&apos;s data service couldn&apos;t be reached when this report was made.</p> : (
        <table className="mt-2 w-full">
          <tbody>{WORLD_INDICATORS.map((i) => { const v = vals[i.key]; return <tr key={i.key}><td className="py-0.5">{i.label} ({i.unit})</td><td className="text-right tabular-nums">{v ? `${v.value.toLocaleString("en", { maximumFractionDigits: i.digits })} (${v.year})` : "No recent figure"}</td></tr>; })}</tbody>
        </table>
      )}
      <p className="mt-1 text-xs text-neutral-500">Source: {ind.source}, {ind.licence}.</p>

      {intel.cities.length > 0 && (<><h2 className={h2}>Cities with the most listings</h2><p className="mt-2">{intel.cities.map((c) => `${c.city} (${fmt(c.n)})`).join(", ")}</p></>)}

      <h2 className={h2}>Selected organisations</h2>
      {MAP_LAYERS.filter((l) => intel.entities[l.key]?.length).map((l) => (
        <div key={l.key} className="mt-3 break-inside-avoid">
          <h3 className="font-semibold">{l.label}</h3>
          <ul className="mt-1 list-disc pl-5">{intel.entities[l.key].map((e) => <li key={e.slug}>{e.name}{e.city ? `, ${e.city}` : ""} <span className="text-neutral-500">({e.source === "CURATED" ? "curated by hand" : SOURCE_LABEL[e.source] ?? e.source})</span></li>)}</ul>
        </div>
      ))}

      <h2 className={h2}>Documented relationships</h2>
      <p className="mt-2">{fmt(intel.relationCounts.total)} documented in ROR, {fmt(intel.relationCounts.international)} with listed organisations in other countries.{intel.partnerCountries.length ? ` Partner countries: ${intel.partnerCountries.map((c) => `${c.name} (${c.n})`).join(", ")}.` : ""}</p>
      {intel.relations.length > 0 && <ul className="mt-1 list-disc pl-5">{intel.relations.slice(0, 15).map((r, i) => <li key={i}>{r.from.name}: {(RELATION_LABEL[r.type] ?? r.type).toLowerCase()} {r.to.name}{r.to.country && r.to.country !== code ? ` (${countryName(r.to.country)})` : ""}</li>)}</ul>}

      {intel.opportunities.length > 0 && (
        <>
          <h2 className={h2}>Opportunities for applicants from {intel.name}</h2>
          <ul className="mt-2 list-disc pl-5">{intel.opportunities.map((o) => <li key={o.slug}>{o.title}, {o.organiser}{o.closesAt ? `, closes ${o.closesAt.slice(0, 10)}` : o.rolling ? ", rolling" : ""}</li>)}</ul>
        </>
      )}

      <p className="mt-10 border-t pt-3 text-[11px] text-neutral-500">
        Made from {brand.baseUrl.replace(/^https?:\/\//, "")}/directories/map. Organisation data: ROR (CC0; locations from GeoNames, CC BY 4.0), DOAJ, OpenAlex, re3data, OpenAIRE and Wikidata, under their stated licences. Names are shown as text only; no organisation is affiliated with or endorses {brand.shortName}.
      </p>
    </main>
  );
}
