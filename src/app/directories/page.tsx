import type { Metadata } from "next";
import { after } from "next/server";
import { autoSyncIfDue } from "@/lib/directories/importers/sync";
import { ArrowRight, Compass } from "lucide-react";
import { getCurrentTenant } from "@/lib/tenant";
import { resourceBrandFor } from "@/lib/resources/tenant-brand-server";
import { searchDescription, searchTitle } from "@/lib/seo-text";
import { SHARE_IMAGES } from "@/lib/share-image";
import { DIRECTORY_COLLECTIONS, DIRECTORY_GROUPS, collectionsInGroup } from "@/lib/directories/collections";
import { parseDirQuery } from "@/lib/directories/query";
import { directoryStats, filterOptionsFor, searchRecords } from "@/lib/directories/server";
import { collectionCover } from "@/lib/directories/covers";
import { DirectoryPageShell } from "@/components/directory/directory-shell";
import { COLLECTION_ICON, PlumBackdrop } from "@/components/directories/directories-ui";
import { DirectoryResults, HeroSearch } from "@/components/directories/directories-explorer";
import { DirectoriesTrust } from "@/components/directories/directories-trust";
import { DirectoriesCta } from "@/components/directories/directories-cta";

/** GET /directories — the institutional, knowledge and business directories. */
export const dynamic = "force-dynamic";
/** Leaves time for the background registry import started after the page is sent. */
export const maxDuration = 300;

const DESCRIPTION =
  "Sixteen directories of organisations and resources: institutions, associations, think tanks, NGOs, labs, repositories, datasets, journals, research tools, infrastructure, accelerators, investors and technology. Free to search, never paid placement.";

export async function generateMetadata(): Promise<Metadata> {
  const brand = await resourceBrandFor(await getCurrentTenant().catch(() => null));
  const title = "Global Directories";
  return {
    title: searchTitle(title, [brand.shortName]),
    description: searchDescription(DESCRIPTION),
    alternates: { canonical: `${brand.baseUrl}/directories`, types: { "application/rss+xml": `${brand.baseUrl}/directories/feed.xml` } },
    openGraph: { title, description: DESCRIPTION, url: `${brand.baseUrl}/directories`, type: "website", siteName: brand.publisher, images: SHARE_IMAGES },
    twitter: { card: "summary_large_image", title, description: DESCRIPTION, images: SHARE_IMAGES },
  };
}

type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function DirectoriesHub({ searchParams }: { searchParams: SP }) {
  after(() => autoSyncIfDue());
  const query = parseDirQuery(await searchParams);
  const brand = await resourceBrandFor(await getCurrentTenant().catch(() => null));
  const [all, inView, result] = await Promise.all([directoryStats(null), query.dir ? directoryStats(query.dir) : null, searchRecords(query)]);
  const counts = all.byCollection;
  const countries = all.countries.filter(([c]) => c !== "INTL" && c !== "EU").length;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Global Directories",
    description: DESCRIPTION,
    url: `${brand.baseUrl}/directories`,
    publisher: { "@type": "Organization", name: brand.publisher, url: brand.baseUrl },
    hasPart: DIRECTORY_COLLECTIONS.map((c) => ({ "@type": "CollectionPage", name: c.title, url: `${brand.baseUrl}/directories/${c.key}` })),
  };

  return (
    <DirectoryPageShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <section className="relative isolate overflow-hidden bg-[oklch(0.24_0.10_292)] text-white">
        <img src={collectionCover("hub")} alt="" width={1600} height={900} fetchPriority="high" decoding="async" className="absolute inset-0 -z-20 size-full object-cover" />
        <PlumBackdrop translucent />
        <div className="mx-auto max-w-6xl px-4 pb-14 pt-14 sm:px-6 sm:pb-16 sm:pt-20">
          <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--gold-300)] backdrop-blur">
            <Compass className="size-3.5" aria-hidden /> Global Directories
          </p>
          <h1 className="mt-5 max-w-3xl font-display text-4xl leading-[1.08] tracking-tight sm:text-6xl">
            Find the{" "}
            <span className="bg-gradient-to-r from-[var(--gold-200)] via-[var(--gold-300)] to-[var(--gold-400)] bg-clip-text text-transparent">organisations and resources</span>{" "}
            behind global knowledge.
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-white/75 sm:text-lg">
            Institutions, research infrastructure, knowledge resources and business partners, each linked to its official website. Free to search, and never paid placement.
          </p>
          <HeroSearch
            query={query}
            directories={DIRECTORY_COLLECTIONS.map((c) => [c.key, c.title])}
            placeholder="Search universities, journals, repositories, investors…"
            quick={[["Universities", { dir: "organizations", category: "Universities" }], ["Open-access journals", { dir: "journals-publishers", category: "Open-access journals" }], ["Research data", { dir: "repositories" }], ...(all.withPremium > 0 ? [["Has premium data", { premium: true }] as [string, { premium: boolean }]] : [])]}
          />
          <dl className="mt-10 grid max-w-3xl grid-cols-2 gap-3 sm:grid-cols-4">
            {[["Directories", DIRECTORY_COLLECTIONS.length], ["Organisations and resources", all.total.toLocaleString("en")], ["Countries + international", countries], all.withPremium > 0 ? ["With premium data", all.withPremium.toLocaleString("en")] : ["Open registries read daily", 4]].map(([k, v]) => (
              <div key={k as string} className="rounded-2xl border border-white/10 bg-white/[0.06] px-4 py-3 backdrop-blur">
                <dd className="font-display text-3xl tabular-nums">{v}</dd>
                <dt className="mt-0.5 text-xs text-white/60">{k}</dt>
              </div>
            ))}
          </dl>
          <nav aria-label="Directory groups" className="mt-8 flex flex-wrap gap-2">
            {DIRECTORY_GROUPS.map((g) => (
              <a key={g.key} href={`#${g.key}`} className="rounded-full border border-white/20 bg-white/5 px-3.5 py-1.5 text-sm text-white/85 transition hover:border-white/40 hover:bg-white/10">
                {g.label}
              </a>
            ))}
          </nav>
        </div>
      </section>

      {DIRECTORY_GROUPS.map((g) => (
        <section key={g.key} id={g.key} className="mx-auto max-w-6xl scroll-mt-24 px-4 pt-14 sm:px-6" aria-labelledby={`grp-${g.key}`}>
                    <h2 id={`grp-${g.key}`} className="font-display text-3xl tracking-tight">{g.label}</h2>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{g.blurb}</p>
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {collectionsInGroup(g.key).map((c) => {
              const Icon = COLLECTION_ICON[c.key] ?? Compass;
              return (
                <a key={c.key} href={`/directories/${c.key}`} data-testid={`dir-card-${c.key}`} className="group relative isolate flex min-h-64 flex-col justify-end overflow-hidden rounded-2xl text-white shadow-[0_14px_34px_-20px_oklch(0.25_0.1_293/0.7)] ring-1 ring-black/5 transition duration-300 hover:-translate-y-1 hover:shadow-[0_22px_44px_-22px_oklch(0.25_0.1_293/0.8)] motion-reduce:transition-none motion-reduce:hover:translate-y-0">
                  <img src={collectionCover(c.key, true)} alt="" width={640} height={360} loading="lazy" decoding="async" className="absolute inset-0 -z-10 size-full object-cover transition duration-700 group-hover:scale-105 motion-reduce:transition-none" />
                  <span aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-[oklch(0.16_0.06_293/0.97)] via-[oklch(0.2_0.08_293/0.7)] to-[oklch(0.2_0.08_293/0.1)]" />
                  <span className="absolute left-4 top-4 inline-flex size-10 items-center justify-center rounded-xl bg-white/15 text-[oklch(0.86_0.11_85)] ring-1 ring-white/25 backdrop-blur-md"><Icon className="size-5" aria-hidden /></span>
                  <span className="absolute right-4 top-4 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-medium tabular-nums ring-1 ring-white/20 backdrop-blur-sm">{(counts[c.key] ?? 0).toLocaleString("en")} listed</span>
                  <span className="p-5">
                    <span className="block font-display text-lg font-semibold leading-snug [text-wrap:balance]">{c.title}</span>
                    <span className="mt-1 line-clamp-2 block text-sm leading-relaxed text-white/75">{c.description}</span>
                    <span className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-[oklch(0.86_0.11_85)]">Explore <ArrowRight className="size-3.5 transition group-hover:translate-x-0.5" aria-hidden /></span>
                  </span>
                </a>
              );
            })}
          </div>
        </section>
      ))}

      <p className="mx-auto max-w-6xl px-4 pt-3 text-[11px] text-muted-foreground sm:px-6">Cover photos from <a href="https://unsplash.com/?utm_source=global_directories&utm_medium=referral" target="_blank" rel="noopener noreferrer" className="underline-offset-2 hover:underline">Unsplash</a>.</p>

      <DirectoryResults {...result} query={query} options={filterOptionsFor(inView ?? all, query.dir)} publisher={brand.shortName} />

      <DirectoriesTrust publisher={brand.shortName} />
      <DirectoriesCta publisher={brand.shortName} directories={DIRECTORY_COLLECTIONS.map((c) => [c.key, c.title])} />
      <div className="pb-20" />
    </DirectoryPageShell>
  );
}
