import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCurrentTenant } from "@/lib/tenant";
import { resourceBrandFor } from "@/lib/resources/tenant-brand-server";
import { searchDescription, searchTitle } from "@/lib/seo-text";
import { SHARE_IMAGES } from "@/lib/share-image";
import { areaByKey, opportunityJsonLd, opportunityStatus } from "@/lib/knowledge-directory";
import { getVisibleBySlug, relatedOpportunities, toPublic } from "@/lib/knowledge-directory-server";
import { DirectoryPageShell } from "@/components/directory/directory-shell";
import { OpportunityDetail } from "@/components/directory/opportunity-detail";

/** GET /directory/[slug] — one listing, server-rendered with structured data. */
export const dynamic = "force-dynamic";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const o = await getVisibleBySlug(slug);
  if (!o) return { title: "Listing not found", robots: { index: false } };
  const brand = await resourceBrandFor(await getCurrentTenant().catch(() => null));
  const url = `${brand.baseUrl}/directory/${o.slug}`;
  const status = opportunityStatus(o);
  const desc = `${o.organiserName}. ${o.summary}`;
  return {
    title: searchTitle(o.title, [areaByKey(o.area)?.short ?? "Opportunity", brand.shortName]),
    description: searchDescription(desc),
    alternates: { canonical: url },
    // Suspended and long-closed listings stay reachable but drop out of search results.
    robots: status === "SUSPENDED" ? { index: false, follow: true } : undefined,
    openGraph: { title: o.title, description: desc, url, type: "website", siteName: brand.publisher, images: SHARE_IMAGES },
    twitter: { card: "summary_large_image", title: o.title, description: desc, images: SHARE_IMAGES },
  };
}

export default async function OpportunityPage({ params }: { params: Params }) {
  const { slug } = await params;
  const o = await getVisibleBySlug(slug);
  if (!o) notFound();
  const brand = await resourceBrandFor(await getCurrentTenant().catch(() => null));
  const now = new Date();
  const url = `${brand.baseUrl}/directory/${o.slug}`;
  const related = await relatedOpportunities(o, now);
  const area = areaByKey(o.area);

  const jsonLd = [
    opportunityJsonLd(o, url),
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Knowledge Directory", item: `${brand.baseUrl}/directory` },
        { "@type": "ListItem", position: 2, name: area?.short ?? o.area, item: `${brand.baseUrl}/directory?area=${o.area}` },
        { "@type": "ListItem", position: 3, name: o.title, item: url },
      ],
    },
  ];

  return (
    <DirectoryPageShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <OpportunityDetail o={toPublic(o, now)} related={related} publisher={brand.shortName} />
    </DirectoryPageShell>
  );
}
