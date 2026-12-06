import { NextRequest, NextResponse } from "next/server";
import { internationalIntel, parseMapFilters } from "@/lib/directories/map-server";

export const dynamic = "force-dynamic";

/** GET /api/directories/map/international — multilateral bodies, development agencies, global networks and international associations. */
export async function GET(req: NextRequest) {
  const data = await internationalIntel(parseMapFilters(req.nextUrl.searchParams));
  return NextResponse.json(data, { headers: { "Cache-Control": "public, s-maxage=600, stale-while-revalidate=3600" } });
}
