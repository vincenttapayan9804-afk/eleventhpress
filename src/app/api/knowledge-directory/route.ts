import { NextRequest, NextResponse } from "next/server";
import { parseDirectoryQuery } from "@/lib/knowledge-directory";
import { searchOpportunities } from "@/lib/knowledge-directory-server";

export const dynamic = "force-dynamic";

/**
 * GET /api/knowledge-directory?q=&area=&funding=&selection=&format=&country=&level=&field=&language=&fee=&status=&sort=&page=
 * Open, read-only search of published listings, for anyone to build on.
 * The same filters as the /directory page.
 */
export async function GET(req: NextRequest) {
  const sp = Object.fromEntries(req.nextUrl.searchParams.entries());
  const result = await searchOpportunities(parseDirectoryQuery(sp));
  return NextResponse.json(result, {
    headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600", "Access-Control-Allow-Origin": "*" },
  });
}
