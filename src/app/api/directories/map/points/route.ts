import { NextRequest, NextResponse } from "next/server";
import { cityPoints, parseLayers, parseMapFilters } from "@/lib/directories/map-server";

export const dynamic = "force-dynamic";

/** GET /api/directories/map/points?layers= — organisations grouped by city, where ROR gives coordinates (GeoNames, CC BY 4.0). */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const points = await cityPoints(parseLayers(sp.get("layers")), parseMapFilters(sp));
  return NextResponse.json(
    { licence: "Coordinates: GeoNames via ROR, CC BY 4.0.", points },
    { headers: { "Cache-Control": "public, s-maxage=600, stale-while-revalidate=3600" } },
  );
}
