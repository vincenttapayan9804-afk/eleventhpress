import { getCurrentTenant } from "@/lib/tenant";
import { resourceBrandFor } from "@/lib/resources/tenant-brand-server";
import { collectionByKey } from "@/lib/directories/collections";
import { searchRecords } from "@/lib/directories/server";

export const dynamic = "force-dynamic";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** GET /directories/feed.xml — the newest 96 entries across the directories as RSS. */
export async function GET() {
  const brand = await resourceBrandFor(await getCurrentTenant().catch(() => null));
  const pages = await Promise.all([1, 2, 3, 4].map((page) => searchRecords({ dir: null, q: "", category: null, country: null, source: null, premium: false, sort: "newest", page })));
  const items = pages.flatMap((p) => p.items).map((e) => {
    const date = new Date(e.lastSyncedAt).toUTCString();
    const link = `${brand.baseUrl}/directories/${e.collection}/${e.slug}`;
    return `<item><title>${esc(e.name)}</title><link>${esc(link)}</link><guid isPermaLink="true">${esc(link)}</guid><category>${esc(collectionByKey(e.collection)?.title ?? e.collection)}</category><description>${esc(e.summary)}</description><pubDate>${date}</pubDate></item>`;
  }).join("");
  const xml = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>${esc(`${brand.shortName} Global Directories`)}</title><link>${esc(`${brand.baseUrl}/directories`)}</link><description>Organisations and resources across sixteen directories.</description>${items}</channel></rss>`;
  return new Response(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } });
}
