import type { Metadata } from "next";
import { getCurrentTenant } from "@/lib/tenant";
import { resourceBrandFor } from "@/lib/resources/tenant-brand-server";
import { searchDescription, searchTitle } from "@/lib/seo-text";
import { SHARE_IMAGES } from "@/lib/share-image";
import { mapOverview, parseMapFilters, type MapOverview } from "@/lib/directories/map-server";
import { worldIndicators } from "@/lib/directories/world-indicators";
import { DirectoryPageShell } from "@/components/directory/directory-shell";
import { IntelligenceMap } from "@/components/directories/intel-map/intelligence-map";

/** GET /directories/map — the Global Intelligence Map. */
export const dynamic = "force-dynamic";

const DESCRIPTION =
  "Explore where the directory's universities, research centres, publishers, NGOs, think tanks, investors and international bodies are based, how they are connected, and what is open to applicants from each country.";

export async function generateMetadata(): Promise<Metadata> {
  const brand = await resourceBrandFor(await getCurrentTenant().catch(() => null));
  const title = "Global Intelligence Map";
  return {
    title: searchTitle(title, [brand.shortName]),
    description: searchDescription(DESCRIPTION),
    alternates: { canonical: `${brand.baseUrl}/directories/map` },
    openGraph: { title, description: DESCRIPTION, url: `${brand.baseUrl}/directories/map`, type: "website", siteName: brand.publisher, images: SHARE_IMAGES },
    twitter: { card: "summary_large_image", title, description: DESCRIPTION, images: SHARE_IMAGES },
  };
}

const EMPTY: MapOverview = { generatedAt: new Date(0).toISOString(), countries: [], international: 0, layerTotals: {}, total: 0, worldwideOpportunities: 0, edges: [], relationships: { total: 0, betweenListed: 0, international: 0 }, history: [] };

type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function MapPage({ searchParams }: { searchParams: SP }) {
  const raw = await searchParams;
  const sp = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));
  const [overview, indicators] = await Promise.all([
    mapOverview(parseMapFilters(sp)).catch((e) => { console.error("[map] overview failed", e); return EMPTY; }),
    worldIndicators(),
  ]);
  return (
    <DirectoryPageShell>
      <IntelligenceMap initial={overview} indicators={indicators} searchParams={sp} />
    </DirectoryPageShell>
  );
}
