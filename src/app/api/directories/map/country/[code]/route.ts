import { NextRequest, NextResponse } from "next/server";
import { countryIntel, parseLayers, parseMapFilters } from "@/lib/directories/map-server";

export const dynamic = "force-dynamic";

/** GET /api/directories/map/country/PH?layers=universities,research — one country in depth. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const code = (await params).code.toUpperCase();
  if (!/^[A-Z]{2}$/.test(code)) return NextResponse.json({ error: "Use a two-letter country code." }, { status: 400 });
  const sp = req.nextUrl.searchParams;
  const data = await countryIntel(code, parseLayers(sp.get("layers")), parseMapFilters(sp));
  return NextResponse.json(data, { headers: { "Cache-Control": "public, s-maxage=600, stale-while-revalidate=3600" } });
}
