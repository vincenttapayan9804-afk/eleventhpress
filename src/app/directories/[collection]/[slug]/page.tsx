import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight, Flag, MapPin, Tag } from "lucide-react";
import { getCurrentTenant } from "@/lib/tenant";
import { resourceBrandFor } from "@/lib/resources/tenant-brand-server";
import { searchDescription, searchTitle } from "@/lib/seo-text";
import { collectionByKey, directoriesDisclaimer, entryVerificationHelp } from "@/lib/directories/collections";
import { ENTRIES_CHECKED_ON, countryName, entriesIn, findEntry } from "@/lib/directories/entries";
import { DirectoryPageShell } from "@/components/directory/directory-shell";
import { TrustBadge } from "@/components/directory/directory-ui";
import { PremiumPanel } from "@/components/directories/directories-ui";
import { EntryCard, SaveEntryButton, ShareButton } from "@/components/directories/directories-client";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

type P = Promise<{ collection: string; slug: string }>;

async function load(params: P) {
  const { collection, slug } = await params;
  const c = collectionByKey(collection);
  const e = c ? findEntry(c.key, slug) : undefined;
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
  const related = entriesIn(c.key).filter((x) => x.slug !== e.slug && x.category === e.category).slice(0, 3);
  const more = related.length ? related : entriesIn(c.key).filter((x) => x.slug !== e.slug).slice(0, 3);
  const checked = new Date(ENTRIES_CHECKED_ON).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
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
      <div className="mx-auto grid max-w-6xl gap-8 px-4 pb-6 pt-10 sm:px-6 lg:grid-cols-[1fr_320px]">
        <div className="min-w-0">
          <a href={`/directories/${c.key}`} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" aria-hidden /> {c.title}</a>
          <p className="mt-6 text-sm font-medium text-[var(--gold-600)] dark:text-[var(--gold-300)]">{e.category}</p>
          <h1 className="mt-1 font-display text-4xl leading-tight tracking-tight sm:text-5xl">{e.name}</h1>
          <p className="mt-4 max-w-2xl text-lg leading-relaxed text-foreground/80">{e.summary}</p>
          <dl className="mt-6 grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border bg-card p-4"><dt className="flex items-center gap-1.5 text-xs text-muted-foreground"><MapPin className="size-3.5" aria-hidden /> Headquarters</dt><dd className="mt-1 font-medium">{e.city ? `${e.city}, ` : ""}{countryName(e.country)}</dd></div>
            <div className="rounded-2xl border bg-card p-4"><dt className="flex items-center gap-1.5 text-xs text-muted-foreground"><Tag className="size-3.5" aria-hidden /> Category</dt><dd className="mt-1 font-medium">{e.category}</dd></div>
          </dl>
          <div className="mt-6 flex flex-wrap gap-2">
            <Button asChild className="h-10 gap-1.5"><a href={e.url} target="_blank" rel="noopener noreferrer">Official website <ArrowUpRight className="size-4" /></a></Button>
            <SaveEntryButton e={e} variant="full" />
            <ShareButton title={e.name} />
          </div>
          <div className="mt-10"><PremiumPanel c={c} /></div>
          <p className="mt-6 text-xs text-muted-foreground">The name identifies the organisation only. {e.name} is not affiliated with or endorsed by {brand.shortName}, and does not endorse it.</p>
        </div>

        <aside className="space-y-4">
          <div className="rounded-2xl border border-border/70 bg-card p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">About this entry</p>
            <div className="mt-3"><TrustBadge v={e.verification} size="md" /></div>
            <p className="mt-2 text-sm leading-relaxed text-foreground/80">{entryVerificationHelp(e.verification, brand.shortName)}</p>
            <dl className="mt-4 space-y-1.5 text-sm">
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Last compiled</dt><dd className="font-medium">{checked}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Taken from</dt><dd><a href={e.url} target="_blank" rel="noopener noreferrer" className="font-medium text-primary hover:underline">Official website</a></dd></div>
            </dl>
          </div>
          <p className="rounded-2xl border border-[var(--gold-400)]/40 bg-[var(--gold-400)]/10 p-4 text-xs leading-relaxed">{directoriesDisclaimer(brand.shortName)}</p>
          {c.caution && <p className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs leading-relaxed">{c.caution}</p>}
          <a href="/contact" className="flex w-full items-center gap-2 rounded-2xl border border-border/70 p-4 text-left text-sm transition hover:border-primary/40">
            <Flag className="size-4 text-muted-foreground" aria-hidden />
            <span><span className="font-medium">Something wrong or out of date?</span><span className="block text-xs text-muted-foreground">Tell us and {brand.shortName} will re-check it.</span></span>
          </a>
        </aside>
      </div>

      <section className="mx-auto max-w-6xl px-4 pb-20 pt-10 sm:px-6" aria-labelledby="dir-more">
        <h2 id="dir-more" className="font-display text-2xl tracking-tight">More in the {c.title}</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-3">{more.map((x) => <EntryCard key={x.slug} e={x} />)}</div>
      </section>
    </DirectoryPageShell>
  );
}
