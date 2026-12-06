import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Columns3 } from "lucide-react";
import { compareRefs } from "@/lib/directory-saves";
import { collectionByKey } from "@/lib/directories/collections";
import { countryName } from "@/lib/directories/country";
import { findRecord } from "@/lib/directories/server";
import { SOURCE_LABEL } from "@/lib/directories/source-labels";
import type { PublicRecord } from "@/lib/directories/types";
import { DirectoryPageShell } from "@/components/directory/directory-shell";
import { CompareTable, type CompareRow } from "@/components/directory/compare-table";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Compare organisations", robots: { index: false, follow: true } };

type SP = Promise<Record<string, string | string[] | undefined>>;

/** GET /directories/compare?e=collection/slug,... — up to four organisations side by side. */
export default async function CompareOrganisations({ searchParams }: { searchParams: SP }) {
  const refs = compareRefs("ORG", (await searchParams).e);
  const items = (await Promise.all(refs.map((r) => { const [c, s] = r.split("/"); return findRecord(c, s); }))).filter((x): x is PublicRecord => x !== null);
  const keys = (pick: (r: PublicRecord) => Record<string, string>) => [...new Set(items.flatMap((r) => Object.keys(pick(r))))];
  const table: CompareRow[] = [
    { label: "Directory", values: items.map((r) => collectionByKey(r.collection)?.title ?? r.collection) },
    { label: "Category", values: items.map((r) => r.category) },
    { label: "Based in", values: items.map((r) => `${r.city ? `${r.city}, ` : ""}${countryName(r.country)}`) },
    { label: "About", values: items.map((r) => r.summary) },
    ...keys((r) => r.facts).map((k) => ({ label: k, values: items.map((r) => r.facts[k] ?? null) })),
    ...keys((r) => r.premium).map((k) => ({ label: k, values: items.map((r) => r.premium[k] ?? null) })),
    { label: "Taken from", values: items.map((r) => (r.source === "CURATED" ? "Compiled from the official website" : `${SOURCE_LABEL[r.source] ?? r.source}, read automatically, not checked by hand`)) },
    { label: "Last refreshed", values: items.map((r) => new Date(r.lastSyncedAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })) },
    { label: "Data licence", values: items.map((r) => r.licence) },
  ];
  return (
    <DirectoryPageShell>
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <Link href="/directories" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Global Directories</Link>
        <h1 className="mt-4 flex items-center gap-2 font-display text-3xl tracking-tight sm:text-4xl"><Columns3 className="size-7 text-[var(--royal-500)]" aria-hidden /> Compare organisations</h1>
        {items.length < 2 ? (
          <div className="mt-8 rounded-2xl border border-dashed border-border p-10 text-center">
            <p className="font-display text-xl">Pick at least two organisations to compare</p>
            <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">Use the compare button on any entry. You can compare up to four side by side.</p>
            <Link href="/directories" className="mt-4 inline-block text-sm font-medium text-primary hover:underline">Browse the directories</Link>
          </div>
        ) : (
          <>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">Details as each source lists them. Anything a source does not give is shown as &ldquo;Not stated&rdquo;. Listing here does not mean any organisation is affiliated with or endorses this site.</p>
            <div className="mt-6">
              <CompareTable
                kind="ORG"
                basePath="/directories/compare"
                param="e"
                columns={items.map((r) => ({ ref: `${r.collection}/${r.slug}`, title: r.name, href: `/directories/${r.collection}/${r.slug}`, subtitle: r.category, officialUrl: r.url, officialLabel: "Official website" }))}
                rows={table}
              />
            </div>
          </>
        )}
      </div>
    </DirectoryPageShell>
  );
}
