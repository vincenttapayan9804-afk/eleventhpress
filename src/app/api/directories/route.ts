import { NextRequest, NextResponse } from "next/server";
import { DIRECTORY_COLLECTIONS } from "@/lib/directories/collections";
import { parseDirQuery } from "@/lib/directories/query";
import { searchRecords } from "@/lib/directories/server";
import { SOURCE_LABEL } from "@/lib/directories/source-labels";

export const dynamic = "force-dynamic";

/**
 * GET /api/directories?dir=&q=&category=&country=&source=&premium=1&sort=&page=
 * Open, read-only data for the sixteen directories (24 per page), for anyone
 * to build on. Imported entries carry their registry's licence: keep it when
 * you reuse them (DOAJ data is CC BY-SA 4.0, ROR locations CC BY 4.0).
 */
export async function GET(req: NextRequest) {
  const sp = Object.fromEntries(req.nextUrl.searchParams.entries());
  if (sp.directory && !sp.dir) sp.dir = sp.directory; // the first version's name for it
  const query = parseDirQuery(sp);
  const r = await searchRecords(query);
  return NextResponse.json(
    {
      note: "Names and links come from each organisation's own website or an open registry. A listing is not an endorsement either way.",
      directories: DIRECTORY_COLLECTIONS.map(({ key, group, title, description, categories }) => ({ key, group, title, description, categories })),
      total: r.total,
      page: r.page,
      pages: r.pages,
      items: r.items.map((e) => ({
        directory: e.collection, slug: e.slug, name: e.name, category: e.category, country: e.country, city: e.city, url: e.url, summary: e.summary,
        verification: e.verification, source: SOURCE_LABEL[e.source] ?? e.source, sourceRecord: e.sourceUrl, licence: e.licence, premium: e.premium, facts: e.facts, lastRefreshed: e.lastSyncedAt,
      })),
    },
    { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400", "Access-Control-Allow-Origin": "*" } },
  );
}
