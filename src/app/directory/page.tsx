import type { Metadata } from "next";
import { after } from "next/server";
import { autoImportIfDue } from "@/lib/knowledge-directory-imports";
import { getCurrentTenant } from "@/lib/tenant";
import { resourceBrandFor } from "@/lib/resources/tenant-brand-server";
import { searchDescription, searchTitle } from "@/lib/seo-text";
import { SHARE_IMAGES } from "@/lib/share-image";
import { COUNTRY_CODES, DIRECTORY_AREAS, areaByKey, directoryQueryString, parseDirectoryQuery } from "@/lib/knowledge-directory";
import { directoryStats, searchOpportunities } from "@/lib/knowledge-directory-server";
import { DirectoryPageShell } from "@/components/directory/directory-shell";
import { DirectoryHome } from "@/components/directory/directory-home";

/**
 * GET /directory — the Open International Knowledge Directory.
 * Server-rendered and crawlable; filters live in the URL so every search can
 * be shared and bookmarked. Only the plain page and single-area views are
 * indexed, so search engines don't see thousands of near-identical pages.
 */
export const dynamic = "force-dynamic";
// Room for the background funding import that may run after the page is sent.
export const maxDuration = 300;

type SP = Promise<Record<string, string | string[] | undefined>>;

const DESCRIPTION =
  "Scholarships, free courses, research funding and events from organisers worldwide. Free to search, checked against official sources, never paid placement.";

export async function generateMetadata({ searchParams }: { searchParams: SP }): Promise<Metadata> {
  const q = parseDirectoryQuery(await searchParams);
  const brand = await resourceBrandFor(await getCurrentTenant().catch(() => null));
  const area = areaByKey(q.area);
  const onlyArea = !!area && directoryQueryString({ ...q, area: null }) === "";
  const url = `${brand.baseUrl}/directory${onlyArea ? `?area=${area!.key}` : ""}`;
  const title = area ? `${area.label}: Open International Knowledge Directory` : "Open International Knowledge Directory";
  return {
    title: searchTitle(title, [brand.shortName]),
    description: searchDescription(area ? `${area.label} from organisers worldwide. ${DESCRIPTION}` : DESCRIPTION),
    alternates: { canonical: url, types: { "application/rss+xml": `${brand.baseUrl}/directory/feed.xml` } },
    robots: directoryQueryString(q) === "" || onlyArea ? undefined : { index: false, follow: true },
    openGraph: { title, description: DESCRIPTION, url, type: "website", siteName: brand.publisher, images: SHARE_IMAGES },
    twitter: { card: "summary_large_image", title, description: DESCRIPTION, images: SHARE_IMAGES },
  };
}

export default async function DirectoryPage({ searchParams }: { searchParams: SP }) {
  const query = parseDirectoryQuery(await searchParams);
  // New EU and US federal funding calls, read at most once every 20 hours, after the response.
  after(() => autoImportIfDue());
  const brand = await resourceBrandFor(await getCurrentTenant().catch(() => null));
  const now = new Date();
  const [result, stats] = await Promise.all([searchOpportunities(query, now), directoryStats(now)]);
  const { countryList: _countries, fieldList, languageList, countryCounts, openToAll, ...summary } = stats; void _countries;
  const named = (codes: readonly string[], type: "region" | "language") => {
    const dn = new Intl.DisplayNames(["en"], { type });
    return codes.map((c): [string, string] => [c, dn.of(c) ?? c]).sort((a, b) => a[1].localeCompare(b[1], "en"));
  };
  const filterOptions = { fields: fieldList, languages: named(languageList, "language"), countries: named(COUNTRY_CODES, "region") };

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        name: "Open International Knowledge Directory",
        description: DESCRIPTION,
        url: `${brand.baseUrl}/directory`,
        publisher: { "@type": "Organization", name: brand.publisher, url: brand.baseUrl, logo: brand.logoUrl },
        hasPart: DIRECTORY_AREAS.map((a) => ({ "@type": "CollectionPage", name: a.label, url: `${brand.baseUrl}/directory?area=${a.key}` })),
        mainEntity: {
          "@type": "ItemList",
          numberOfItems: result.total,
          itemListElement: result.items.map((o, i) => ({ "@type": "ListItem", position: i + 1, url: `${brand.baseUrl}/directory/${o.slug}`, name: o.title })),
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: brand.baseUrl },
          { "@type": "ListItem", position: 2, name: "Knowledge Directory", item: `${brand.baseUrl}/directory` },
        ],
      },
    ],
  };

  return (
    <DirectoryPageShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <DirectoryHome
        items={result.items}
        total={result.total}
        page={result.page}
        pages={result.pages}
        query={query}
        stats={summary}
        publisher={brand.shortName}
        filterOptions={filterOptions}
        countryCounts={countryCounts}
        openToAll={openToAll}
      />
    </DirectoryPageShell>
  );
}
