import { db } from "@/lib/db";
import { ensureCatalogue } from "@/lib/knowledge-directory-server";
import { directoryRss } from "@/lib/knowledge-directory";
import { getCurrentTenant } from "@/lib/tenant";
import { resourceBrandFor } from "@/lib/resources/tenant-brand-server";

export const dynamic = "force-dynamic";

/** GET /directory/feed.xml — the 50 newest published listings as RSS. */
export async function GET() {
  await ensureCatalogue();
  const brand = await resourceBrandFor(await getCurrentTenant().catch(() => null));
  const rows = await db.opportunity.findMany({
    where: { publishState: "PUBLISHED" },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: { slug: true, title: true, summary: true, organiserName: true, area: true, closesAt: true, createdAt: true },
  });
  return new Response(directoryRss(rows, brand.baseUrl, brand.shortName), {
    headers: { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "public, s-maxage=900, stale-while-revalidate=3600" },
  });
}
