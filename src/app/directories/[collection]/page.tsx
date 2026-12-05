import type { Metadata } from "next";
import { after } from "next/server";
import { autoSyncIfDue } from "@/lib/directories/importers/sync";
import { notFound } from "next/navigation";
import { AlertTriangle, ArrowLeft, Compass } from "lucide-react";
import { getCurrentTenant } from "@/lib/tenant";
import { resourceBrandFor } from "@/lib/resources/tenant-brand-server";
import { searchDescription, searchTitle } from "@/lib/seo-text";
import { SHARE_IMAGES } from "@/lib/share-image";
import { DIRECTORY_COLLECTIONS, DIRECTORY_GROUPS, collectionByKey } from "@/lib/directories/collections";
import { parseDirQuery } from "@/lib/directories/query";
import { directoryStats, filterOptionsFor, searchRecords } from "@/lib/directories/server";
import { collectionCover } from "@/lib/directories/covers";
import { SOURCE_LABEL } from "@/lib/directories/source-labels";
import { DirectoryPageShell } from "@/components/directory/directory-shell";
import { COLLECTION_ICON, PlumBackdrop, PremiumPanel, SourcesList } from "@/components/directories/directories-ui";
import { DirectoryResults, HeroSearch } from "@/components/directories/directories-explorer";
import { DirectoriesTrust } from "@/components/directories/directories-trust";
import { DirectoriesCta } from "@/components/directories/directories-cta";

export const dynamic = "force-dynamic";
/** Leaves time for the background registry import started after the page is sent. */
export const maxDuration = 300;

type P = Promise<{ collection: string }>;
type SP = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata({ params }: { params: P }): Promise<Metadata> {
  const c = collectionByKey((await params).collection);
  if (!c) return {};
  const brand = await resourceBrandFor(await getCurrentTenant().catch(() => null));
  const url = `${brand.baseUrl}/directories/${c.key}`;
  return {
    title: searchTitle(c.title, [brand.shortName]),
    description: searchDescription(c.description),
    alternates: { canonical: url },
    openGraph: { title: c.title, description: c.description, url, type: "website", siteName: brand.publisher, images: SHARE_IMAGES },
    twitter: { card: "summary_large_image", title: c.title, description: c.description, images: SHARE_IMAGES },
  };
}

export default async function CollectionPage({ params, searchParams }: { params: P; searchParams: SP }) {
  after(() => autoSyncIfDue());
  const c = collectionByKey((await params).collection);
  if (!c) notFound();
  const query = parseDirQuery(await searchParams, c.key);
  const brand = await resourceBrandFor(await getCurrentTenant().catch(() => null));
  const [stats, result] = await Promise.all([directoryStats(c.key), searchRecords(query)]);
  const registries = Object.keys(stats.sources).filter((s) => s !== "CURATED").map((s) => SOURCE_LABEL[s] ?? s);
  const group = DIRECTORY_GROUPS.find((g) => g.key === c.group)!;
  const Icon = COLLECTION_ICON[c.key] ?? Compass;
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        name: c.title,
        description: c.description,
        url: `${brand.baseUrl}/directories/${c.key}`,
        mainEntity: {
          "@type": "ItemList",
          numberOfItems: stats.total,
          itemListElement: result.items.map((e, i) => ({ "@type": "ListItem", position: (result.page - 1) * 24 + i + 1, name: e.name, url: `${brand.baseUrl}/directories/${c.key}/${e.slug}` })),
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: brand.baseUrl },
          { "@type": "ListItem", position: 2, name: "Global Directories", item: `${brand.baseUrl}/directories` },
          { "@type": "ListItem", position: 3, name: c.title, item: `${brand.baseUrl}/directories/${c.key}` },
        ],
      },
    ],
  };

  return (
    <DirectoryPageShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <section className="relative isolate overflow-hidden bg-[oklch(0.24_0.10_292)] text-white">
        <img src={collectionCover(c.key)} alt="" width={1600} height={900} fetchPriority="high" decoding="async" className="absolute inset-0 -z-20 size-full object-cover" />
        <PlumBackdrop translucent />
        <div className="mx-auto max-w-6xl px-4 pb-12 pt-10 sm:px-6 sm:pb-14 sm:pt-14">
          <a href="/directories" className="inline-flex items-center gap-1.5 text-sm text-white/70 hover:text-white"><ArrowLeft className="size-4" aria-hidden /> Global Directories</a>
          <p className="mt-6 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--gold-300)] backdrop-blur">
            <Icon className="size-3.5" aria-hidden /> {group.label}
          </p>
          <h1 className="mt-4 max-w-3xl font-display text-4xl leading-[1.08] tracking-tight sm:text-5xl">{c.title}</h1>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-white/75 sm:text-lg">{c.description}</p>
          <HeroSearch
            query={query}
            fixedDir={c.key}
            placeholder={`Search the ${c.short.toLowerCase()} directory…`}
            quick={[...c.categories.filter((k) => stats.byCategory[k]).slice(0, 4).map((k): [string, { category: string }] => [k, { category: k }]), ...(stats.withPremium ? [["Has premium data", { premium: true }] as [string, { premium: boolean }]] : [])]}
          />
          <dl className="mt-8 grid max-w-3xl grid-cols-2 gap-3 sm:grid-cols-4">
            {[["Listed", stats.total.toLocaleString("en")], ["Countries", stats.countries.filter(([k]) => k !== "INTL" && k !== "EU").length], ["Categories", Object.keys(stats.byCategory).length], stats.withPremium > 0 ? ["With premium data", stats.withPremium.toLocaleString("en")] : ["Official sources", c.sources.length]].map(([k, v]) => (
              <div key={k as string} className="rounded-2xl border border-white/10 bg-white/[0.08] px-4 py-3 backdrop-blur">
                <dd className="font-display text-2xl tabular-nums sm:text-3xl">{v}</dd>
                <dt className="mt-0.5 text-xs text-white/65">{k}</dt>
              </div>
            ))}
          </dl>
          <p className="mt-5 text-xs text-white/60">Hand-picked entries{registries.length ? `, plus daily imports from ${registries.join(", ")}` : ""}. Each links to its official website.</p>
        </div>
      </section>

      {c.caution && (
        <section className="mx-auto max-w-6xl px-4 pt-10 sm:px-6">
          <p className="flex items-start gap-2 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm"><AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden /> {c.caution}</p>
        </section>
      )}

      <DirectoryResults {...result} query={query} options={filterOptionsFor(stats, c.key)} fixedDir={c.key} publisher={brand.shortName} />

      <section className="mx-auto grid max-w-6xl gap-6 px-4 pt-14 sm:px-6 lg:grid-cols-2">
        <div>
          <h2 className="font-display text-2xl tracking-tight">Premium profiles</h2>
          <p className="mt-1 text-sm text-muted-foreground">What a full profile in this directory adds.</p>
          <div className="mt-4"><PremiumPanel c={c} /></div>
        </div>
        <div>
          <h2 className="font-display text-2xl tracking-tight">Where the data comes from</h2>
          <p className="mt-1 text-sm text-muted-foreground">We only read a registry automatically where it publishes an official API or data download, within its licence. A public website is not treated as permission to extract data.</p>
          <SourcesList c={c} />
          <p className="mt-3 text-[11px] text-muted-foreground">Cover photo from <a href="https://unsplash.com/?utm_source=global_directories&utm_medium=referral" target="_blank" rel="noopener noreferrer" className="underline-offset-2 hover:underline">Unsplash</a>.</p>
        </div>
      </section>

      <DirectoriesTrust publisher={brand.shortName} />
      <DirectoriesCta publisher={brand.shortName} directories={DIRECTORY_COLLECTIONS.map((x) => [x.key, x.title])} defaultDirectory={c.key} />
      <div className="pb-20" />
    </DirectoryPageShell>
  );
}
