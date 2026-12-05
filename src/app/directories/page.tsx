import type { Metadata } from "next";
import { ArrowRight, Compass } from "lucide-react";
import { getCurrentTenant } from "@/lib/tenant";
import { resourceBrandFor } from "@/lib/resources/tenant-brand-server";
import { searchDescription, searchTitle } from "@/lib/seo-text";
import { SHARE_IMAGES } from "@/lib/share-image";
import { DIRECTORY_COLLECTIONS, DIRECTORY_GROUPS, collectionsInGroup } from "@/lib/directories/collections";
import { DIRECTORY_ENTRIES, countByCollection } from "@/lib/directories/entries";
import { DirectoryPageShell } from "@/components/directory/directory-shell";
import { COLLECTION_ICON, GROUP_LETTER, PlumBackdrop } from "@/components/directories/directories-ui";
import { EntryBrowser, SavedButton } from "@/components/directories/directories-client";
import { DirectoriesTrust } from "@/components/directories/directories-trust";
import { DirectoriesCta } from "@/components/directories/directories-cta";

/** GET /directories — the institutional, knowledge and business directories. */
export const dynamic = "force-dynamic";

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

export default async function DirectoriesHub() {
  const brand = await resourceBrandFor(await getCurrentTenant().catch(() => null));
  const counts = countByCollection();
  const names = Object.fromEntries(DIRECTORY_COLLECTIONS.map((c) => [c.key, c.short]));
  const countries = new Set(DIRECTORY_ENTRIES.map((e) => e.country).filter((c) => c !== "INTL")).size;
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
        <PlumBackdrop />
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
          <dl className="mt-10 grid max-w-3xl grid-cols-2 gap-3 sm:grid-cols-4">
            {[["Directories", DIRECTORY_COLLECTIONS.length], ["Organisations and resources", DIRECTORY_ENTRIES.length], ["Countries + international", countries], ["Paid placements", 0]].map(([k, v]) => (
              <div key={k as string} className="rounded-2xl border border-white/10 bg-white/[0.06] px-4 py-3 backdrop-blur">
                <dd className="font-display text-3xl tabular-nums">{v}</dd>
                <dt className="mt-0.5 text-xs text-white/60">{k}</dt>
              </div>
            ))}
          </dl>
          <nav aria-label="Directory groups" className="mt-8 flex flex-wrap gap-2">
            {DIRECTORY_GROUPS.map((g) => (
              <a key={g.key} href={`#${g.key}`} className="rounded-full border border-white/20 bg-white/5 px-3.5 py-1.5 text-sm text-white/85 transition hover:border-white/40 hover:bg-white/10">
                <span className="font-semibold text-[var(--gold-300)]">{GROUP_LETTER[g.key]})</span> {g.label}
              </a>
            ))}
          </nav>
        </div>
      </section>

      {DIRECTORY_GROUPS.map((g) => (
        <section key={g.key} id={g.key} className="mx-auto max-w-6xl scroll-mt-24 px-4 pt-14 sm:px-6" aria-labelledby={`grp-${g.key}`}>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--gold-600)] dark:text-[var(--gold-300)]">{GROUP_LETTER[g.key]})</p>
          <h2 id={`grp-${g.key}`} className="mt-1 font-display text-3xl tracking-tight">{g.label}</h2>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{g.blurb}</p>
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {collectionsInGroup(g.key).map((c) => {
              const Icon = COLLECTION_ICON[c.key] ?? Compass;
              return (
                <a key={c.key} href={`/directories/${c.key}`} className="group flex flex-col rounded-2xl border border-border/70 bg-card p-5 transition hover:-translate-y-0.5 hover:border-[var(--royal-300)]/60 hover:shadow-md motion-reduce:hover:translate-y-0" data-testid={`dir-card-${c.key}`}>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex size-10 items-center justify-center rounded-xl bg-[var(--royal-500)]/10 text-[var(--royal-600)] ring-1 ring-[var(--royal-500)]/20"><Icon className="size-5" aria-hidden /></span>
                    <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium tabular-nums text-muted-foreground">{counts[c.key]} listed</span>
                  </div>
                  <h3 className="mt-4 font-display text-lg font-semibold leading-snug group-hover:text-primary">{c.title}</h3>
                  <p className="mt-1 flex-1 text-sm leading-relaxed text-muted-foreground">{c.description}</p>
                  <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-primary">Explore <ArrowRight className="size-3.5 transition group-hover:translate-x-0.5" aria-hidden /></span>
                </a>
              );
            })}
          </div>
        </section>
      ))}

      <section className="mx-auto max-w-6xl px-4 pt-16 sm:px-6" aria-labelledby="dirs-all">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--gold-600)] dark:text-[var(--gold-300)]">Search</p>
            <h2 id="dirs-all" className="mt-1 font-display text-3xl tracking-tight">Search every directory</h2>
          </div>
          <SavedButton />
        </div>
        <div className="mt-5">
          <EntryBrowser entries={[...DIRECTORY_ENTRIES]} directoryNames={names} placeholder="Search organisations, resources, cities…" idleLimit={6} />
        </div>
      </section>

      <DirectoriesTrust publisher={brand.shortName} />
      <DirectoriesCta publisher={brand.shortName} directories={DIRECTORY_COLLECTIONS.map((c) => [c.key, c.title])} />
      <div className="pb-20" />
    </DirectoryPageShell>
  );
}
