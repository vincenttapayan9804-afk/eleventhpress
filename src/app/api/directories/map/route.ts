import { NextRequest, NextResponse } from "next/server";
import { mapOverview, parseMapFilters } from "@/lib/directories/map-server";

export const dynamic = "force-dynamic";

/**
 * GET /api/directories/map?source=&premium=1&verification=&fresh=
 * Listings per country and map layer, coverage counts, documented
 * relationships between countries (from ROR) and country-specific
 * opportunity counts. Measures this directory's coverage only.
 */
export async function GET(req: NextRequest) {
  const data = await mapOverview(parseMapFilters(req.nextUrl.searchParams));
  return NextResponse.json(data, { headers: { "Cache-Control": "public, s-maxage=600, stale-while-revalidate=3600" } });
}
