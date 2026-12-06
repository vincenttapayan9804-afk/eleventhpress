import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight, Flag, MapPin, Tag } from "lucide-react";
import { getCurrentTenant } from "@/lib/tenant";
import { resourceBrandFor } from "@/lib/resources/tenant-brand-server";
import { searchDescription, searchTitle } from "@/lib/seo-text";
import { collectionByKey, directoriesDisclaimer, entryVerificationHelp } from "@/lib/directories/collections";
import { countryName } from "@/lib/directories/country";
import { findRecord, relatedRecords } from "@/lib/directories/server";
import { SOURCE_HOME, SOURCE_LABEL } from "@/lib/directories/source-labels";
import { collectionCover } from "@/lib/directories/covers";
import { DirectoryPageShell } from "@/components/directory/directory-shell";
import { TrustBadge } from "@/components/directory/directory-ui";
import { PremiumPanel } from "@/components/directories/directories-ui";
import { EntryCard, SaveEntryButton, ShareButton } from "@/components/directories/directories-client";
import { Button } from "@/components/ui/button";
import { CompareToggle, CompareTray, FollowButton } from "@/components/directory/phase1-ui";
import { organiserQuery } from "@/lib/directory-saves";

export const dynamic = "force-dynamic";

type P = Promise<{ collection: string; slug: string }>;

async function load(params: P) {
  const { collection, slug } = await params;
  const c = collectionByKey(collection);
  const e = c ? await findRecord(c.key, slug) : null;
  return c && e ? { c, e } : null;
}

export async function generateMetadata({ params }: { params: P }): Promise<Metadata> {
  const r = await load(params);
  if (!r) return {};
  const brand = await resourceBrandFor(await getCurrentTenant().catch(() => null));
  return {
    title: searchTitle(`${r.e.name}: ${r.c.title}`, [brand.shortName]),
    description: searchDescription(`${r.e.summary} ${r.e.category}, ${countryName(r.e.country)}.`),
    alternates: { canonical: `${brand.baseUrl}/directories/${r.c.key}/${r.e.slug}` },
  };
}

export default async function EntryPage({ params }: { params: P }) {
  const r = await load(params);
  if (!r) notFound();
  const { c, e } = r;
  const brand = await resourceBrandFor(await getCurrentTenant().catch(() => null));
  const more = await relatedRecords(e);
  const checked = new Date(e.lastSyncedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  const premium = Object.entries(e.premium);
  const facts = Object.entries(e.facts);
  const imported = e.source !== "CURATED";
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        name: e.name,
        url: e.url,
        description: e.summary,
        ...(e.country !== "INTL" && e.country !== "EU" ? { address: { "@type": "PostalAddress", addressCountry: e.country, ...(e.city ? { addressLocality: e.city } : {}) } } : {}),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Global Directories", item: `${brand.baseUrl}/directories` },
          { "@type": "ListItem", position: 2, name: c.title, item: `${brand.baseUrl}/directories/${c.key}` },
          { "@type": "ListItem", position: 3, name: e.name, item: `${brand.baseUrl}/directories/${c.key}/${e.slug}` },
        ],
      },
    ],
  };

  return (
    <DirectoryPageShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <section className="relative isolate overflow-hidden bg-[oklch(0.24_0.10_292)] text-white">
        <img src={collectionCover(c.key)} alt="" width={1600} height={900} decoding="async" className="absolute inset-0 -z-20 size-full object-cover" />
        <span aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-r from-[oklch(0.17_0.07_293/0.96)] via-[oklch(0.2_0.08_293/0.85)] to-[oklch(0.22_0.08_293/0.55)]" />
        <div className="mx-auto max-w-6xl px-4 pb-10 pt-8 sm:px-6 sm:pb-12">
          <a href={`/directories/${c.key}`} className="inline-flex items-center gap-1.5 text-sm text-white/70 hover:text-white"><ArrowLeft className="size-4" aria-hidden /> {c.title}</a>
          <p className="mt-6 text-sm font-medium text-[oklch(0.86_0.11_85)]">{e.category}</p>
          <h1 className="mt-1 max-w-4xl font-display text-4xl leading-tight tracking-tight [text-wrap:balance] sm:text-5xl">{e.name}</h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-white/80 sm:text-lg">{e.summary}</p>
        </div>
      </section>
      <div className="mx-auto grid max-w-6xl gap-8 px-4 pb-6 pt-8 sm:px-6 lg:grid-cols-[1fr_320px]">
        <div className="min-w-0">
          <dl className="mt-6 grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border bg-card p-4"><dt className="flex items-center gap-1.5 text-xs text-muted-foreground"><MapPin className="size-3.5" aria-hidden /> Headquarters</dt><dd className="mt-1 font-medium">{e.city ? `${e.city}, ` : ""}{countryName(e.country)}</dd></div>
            <div className="rounded-2xl border bg-card p-4"><dt className="flex items-center gap-1.5 text-xs text-muted-foreground"><Tag className="size-3.5" aria-hidden /> Category</dt><dd className="mt-1 font-medium">{e.category}</dd></div>
          </dl>
          <div className="mt-6 flex flex-wrap gap-2">
            <Button asChild className="h-10 gap-1.5"><a href={e.url} target="_blank" rel="noopener noreferrer">Official website <ArrowUpRight className="size-4" /></a></Button>
            <SaveEntryButton e={e} variant="full" />
            <ShareButton title={e.name} />
            <CompareToggle kind="ORG" variant="full" item={{ ref: `${e.collection}/${e.slug}`, title: e.name }} />
            <FollowButton query={organiserQuery(e.name, e.url)} name={e.name} />
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Follow to get an email when {e.name} has a new opportunity listed in the Knowledge Directory.</p>
          {premium.length > 0 && (
            <section className="mt-10 rounded-2xl border border-[var(--gold-400)]/40 bg-gradient-to-br from-[var(--gold-400)]/10 to-transparent p-5" aria-labelledby="dir-premium">
              <h2 id="dir-premium" className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--gold-700)] dark:text-[var(--gold-300)]">Premium data</h2>
              <dl className="mt-4 grid gap-3 sm:grid-cols-2">
                {premium.map(([k, v]) => (
                  <div key={k} className="rounded-xl border bg-background/70 p-3"><dt className="text-xs text-muted-foreground">{k}</dt><dd className="mt-1 text-sm font-medium [overflow-wrap:anywhere]">{v}</dd></div>
                ))}
              </dl>
              <p className="mt-3 text-xs text-muted-foreground">Read from {SOURCE_LABEL[e.source] ?? e.source}, not checked by {brand.shortName}. Always confirm on the official website.</p>
            </section>
          )}
          {facts.length > 0 && (
            <section className="mt-6" aria-labelledby="dir-facts">
              <h2 id="dir-facts" className="font-display text-xl tracking-tight">Registry facts</h2>
              <dl className="mt-3 divide-y rounded-2xl border bg-card">
                {facts.map(([k, v]) => (
                  <div key={k} className="flex flex-col gap-1 px-4 py-2.5 text-sm sm:flex-row sm:justify-between sm:gap-6"><dt className="text-muted-foreground">{k}</dt><dd className="font-medium sm:text-right [overflow-wrap:anywhere]">{v}</dd></div>
                ))}
              </dl>
            </section>
          )}
          {premium.length === 0 && <div className="mt-10"><PremiumPanel c={c} /></div>}
          <p className="mt-6 text-xs text-muted-foreground">The name identifies the organisation only. {e.name} is not affiliated with or endorsed by {brand.shortName}, and does not endorse it.</p>
        </div>

        <aside className="space-y-4">
          <div className="rounded-2xl border border-border/70 bg-card p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">About this entry</p>
            <div className="mt-3"><TrustBadge v={e.verification} size="md" /></div>
            <p className="mt-2 text-sm leading-relaxed text-foreground/80">{imported ? `Read automatically from ${SOURCE_LABEL[e.source] ?? e.source}, an open registry, and refreshed regularly. Not checked by hand by ${brand.shortName}: always confirm details on the official website.` : entryVerificationHelp(e.verification, brand.shortName)}</p>
            <dl className="mt-4 space-y-1.5 text-sm">
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">{imported ? "Last refreshed" : "Last compiled"}</dt><dd className="font-medium">{checked}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Taken from</dt><dd className="text-right">{imported ? <a href={e.sourceUrl ?? SOURCE_HOME[e.source]} target="_blank" rel="noopener noreferrer" className="font-medium text-primary hover:underline">{SOURCE_LABEL[e.source] ?? e.source} record</a> : <a href={e.url} target="_blank" rel="noopener noreferrer" className="font-medium text-primary hover:underline">Official website</a>}</dd></div>
            </dl>
            {imported && e.licence && <p className="mt-3 border-t pt-3 text-[11px] leading-relaxed text-muted-foreground">Data: {e.licence} {SOURCE_LABEL[e.source] ?? e.source} is not affiliated with {brand.shortName} and does not endorse it.</p>}
          </div>
          <p className="rounded-2xl border border-[var(--gold-400)]/40 bg-[var(--gold-400)]/10 p-4 text-xs leading-relaxed">{directoriesDisclaimer(brand.shortName)}</p>
          {c.caution && <p className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs leading-relaxed">{c.caution}</p>}
          <a href="/contact" className="flex w-full items-center gap-2 rounded-2xl border border-border/70 p-4 text-left text-sm transition hover:border-primary/40">
            <Flag className="size-4 text-muted-foreground" aria-hidden />
            <span><span className="font-medium">Something wrong or out of date?</span><span className="block text-xs text-muted-foreground">Tell us and {brand.shortName} will re-check it.</span></span>
          </a>
        </aside>
      </div>

      {more.length > 0 && <section className="mx-auto max-w-6xl px-4 pb-20 pt-10 sm:px-6" aria-labelledby="dir-more">
        <h2 id="dir-more" className="font-display text-2xl tracking-tight">More in the {c.title}</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-3">{more.map((x) => <EntryCard key={x.id} e={x} />)}</div>
      </section>}
      {more.length === 0 && <div className="pb-20" />}
      <CompareTray kind="ORG" />
    </DirectoryPageShell>
  );
}
