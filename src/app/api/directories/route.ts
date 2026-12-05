import { NextRequest, NextResponse } from "next/server";
import { DIRECTORY_COLLECTIONS } from "@/lib/directories/collections";
import { DIRECTORY_ENTRIES, ENTRIES_CHECKED_ON, filterEntries } from "@/lib/directories/entries";

export const dynamic = "force-dynamic";

/**
 * GET /api/directories?directory=&category=&country=&q=
 * Open, read-only data for the sixteen directories, for anyone to build on.
 * Without filters it also lists the directories and their categories.
 */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const directory = sp.get("directory") ?? "";
  const base = directory ? DIRECTORY_ENTRIES.filter((e) => e.collection === directory) : DIRECTORY_ENTRIES;
  const items = filterEntries(base, { text: sp.get("q") ?? "", category: sp.get("category") ?? "", country: sp.get("country") ?? "" });
  return NextResponse.json(
    {
      compiledOn: ENTRIES_CHECKED_ON,
      note: "Names and links come from each organisation's own website. A listing is not an endorsement either way.",
      directories: DIRECTORY_COLLECTIONS.map(({ key, group, title, description, categories }) => ({ key, group, title, description, categories })),
      total: items.length,
      items: items.map(({ collection, slug, name, category, country, city, url, summary, verification }) => ({ directory: collection, slug, name, category, country, city: city ?? null, url, summary, verification })),
    },
    { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400", "Access-Control-Allow-Origin": "*" } },
  );
}
