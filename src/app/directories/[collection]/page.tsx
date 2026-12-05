import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AlertTriangle, ArrowLeft, Compass } from "lucide-react";
import { getCurrentTenant } from "@/lib/tenant";
import { resourceBrandFor } from "@/lib/resources/tenant-brand-server";
import { searchDescription, searchTitle } from "@/lib/seo-text";
import { SHARE_IMAGES } from "@/lib/share-image";
import { DIRECTORY_COLLECTIONS, DIRECTORY_GROUPS, collectionByKey } from "@/lib/directories/collections";
import { ENTRIES_CHECKED_ON, entriesIn } from "@/lib/directories/entries";
import { DirectoryPageShell } from "@/components/directory/directory-shell";
import { COLLECTION_ICON, GROUP_LETTER, PlumBackdrop, PremiumPanel, SourcesList } from "@/components/directories/directories-ui";
import { EntryBrowser, SavedButton } from "@/components/directories/directories-client";
import { DirectoriesTrust } from "@/components/directories/directories-trust";
import { DirectoriesCta } from "@/components/directories/directories-cta";

export const dynamic = "force-dynamic";

type P = Promise<{ collection: string }>;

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

export default async function CollectionPage({ params }: { params: P }) {
  const c = collectionByKey((await params).collection);
  if (!c) notFound();
  const brand = await resourceBrandFor(await getCurrentTenant().catch(() => null));
  const entries = entriesIn(c.key);
  const group = DIRECTORY_GROUPS.find((g) => g.key === c.group)!;
  const Icon = COLLECTION_ICON[c.key] ?? Compass;
  const checked = new Date(ENTRIES_CHECKED_ON).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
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
          numberOfItems: entries.length,
          itemListElement: entries.map((e, i) => ({ "@type": "ListItem", position: i + 1, name: e.name, url: `${brand.baseUrl}/directories/${c.key}/${e.slug}` })),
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
        <PlumBackdrop />
        <div className="mx-auto max-w-6xl px-4 pb-12 pt-10 sm:px-6 sm:pb-14 sm:pt-14">
          <a href="/directories" className="inline-flex items-center gap-1.5 text-sm text-white/70 hover:text-white"><ArrowLeft className="size-4" aria-hidden /> Global Directories</a>
          <p className="mt-6 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--gold-300)] backdrop-blur">
            <Icon className="size-3.5" aria-hidden /> {GROUP_LETTER[c.group]}) {group.label}
          </p>
          <h1 className="mt-4 max-w-3xl font-display text-4xl leading-[1.08] tracking-tight sm:text-5xl">{c.title}</h1>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-white/75 sm:text-lg">{c.description}</p>
          <p className="mt-5 text-xs text-white/55">{entries.length} listed · compiled from official websites on {checked}</p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pt-10 sm:px-6">
        {c.caution && (
          <p className="mb-6 flex items-start gap-2 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm"><AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden /> {c.caution}</p>
        )}
        <div className="flex justify-end"><SavedButton /></div>
        <div className="mt-3">
          <EntryBrowser entries={entries} categories={c.categories} placeholder={`Search the ${c.short.toLowerCase()} directory…`} />
        </div>
      </section>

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
        </div>
      </section>

      <DirectoriesTrust publisher={brand.shortName} />
      <DirectoriesCta publisher={brand.shortName} directories={DIRECTORY_COLLECTIONS.map((x) => [x.key, x.title])} defaultDirectory={c.key} />
      <div className="pb-20" />
    </DirectoryPageShell>
  );
}
