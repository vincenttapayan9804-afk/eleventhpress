import { NextRequest, NextResponse } from "next/server";
import { exportRows, parseLayers, parseMapFilters, toCsv } from "@/lib/directories/map-server";
import { countryName } from "@/lib/directories/country";
import { layerOf, MAP_LAYERS } from "@/lib/directories/map-layers";
import { SOURCE_LABEL } from "@/lib/directories/source-labels";

export const dynamic = "force-dynamic";

/**
 * GET /api/directories/map/export?countries=PH,DE&layers=universities
 * The listings behind the map as a CSV file (up to 5,000 rows). Imported rows
 * keep their registry's licence in the last column.
 */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const countries = [...new Set((sp.get("countries") ?? "").toUpperCase().split(","))].filter((c) => /^[A-Z]{2}$/.test(c)).slice(0, 12);
  if (!countries.length) return NextResponse.json({ error: "Choose at least one country." }, { status: 400 });
  const rows = await exportRows(countries, parseLayers(sp.get("layers")), parseMapFilters(sp));
  const base = req.nextUrl.origin;
  const layerName = Object.fromEntries(MAP_LAYERS.map((l) => [l.key, l.short]));
  const csv = toCsv([
    ["Name", "Layer", "Category", "Country", "City", "Official website", "Directory page", "Source", "Status", "Last refreshed", "Licence of imported data"],
    ...rows.map((r) => [
      r.name, layerName[layerOf(r.collection, r.category)] ?? "", r.category, countryName(r.country), r.city, r.url, `${base}/directories/${r.collection}/${r.slug}`,
      SOURCE_LABEL[r.source] ?? r.source, r.verification === "VERIFIED" ? "Officially verified" : r.verification === "COMMUNITY" ? "Community-submitted" : "Source-listed",
      r.lastSyncedAt.toISOString().slice(0, 10), r.licence,
    ]),
  ]);
  const name = `directory-${countries.join("-").toLowerCase()}-${new Date().toISOString().slice(0, 10)}.csv`;
  return new NextResponse("﻿" + csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "no-store" } });
}
