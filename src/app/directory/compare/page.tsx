import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Columns3 } from "lucide-react";
import { db } from "@/lib/db";
import {
  COVERAGE_LABEL, FORMAT_LABEL, FUNDING_LABEL, LEVEL_LABEL, SELECTION_LABEL, STATUS_LABEL, VERIFICATION_LABEL, areaByKey,
} from "@/lib/knowledge-directory";
import { toPublic } from "@/lib/knowledge-directory-server";
import { compareRefs } from "@/lib/directory-saves";
import { DirectoryPageShell } from "@/components/directory/directory-shell";
import { CompareTable, type CompareRow } from "@/components/directory/compare-table";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Compare opportunities", robots: { index: false, follow: true } };

type SP = Promise<Record<string, string | string[] | undefined>>;

const day = (iso: string | null, tz: string | null) =>
  iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: tz || "UTC" }) : null;
const region = (c: string) => (c === "WORLDWIDE" ? "Worldwide" : new Intl.DisplayNames(["en"], { type: "region" }).of(c) ?? c);
const lang = (c: string) => new Intl.DisplayNames(["en"], { type: "language" }).of(c) ?? c;
const list = (xs: string[]) => (xs.length ? xs.join(", ") : null);

/** GET /directory/compare?s=a,b,c — up to four listings side by side. */
export default async function ComparePage({ searchParams }: { searchParams: SP }) {
  const refs = compareRefs("OPP", (await searchParams).s);
  const rows = refs.length ? await db.opportunity.findMany({ where: { slug: { in: refs }, publishState: "PUBLISHED" } }) : [];
  const now = new Date();
  const items = refs.map((r) => rows.find((o) => o.slug === r)).filter((o) => o !== undefined).map((o) => toPublic(o, now));

  const table: CompareRow[] = [
    { label: "Area", values: items.map((o) => o.subtype || areaByKey(o.area)?.label || null) },
    { label: "Status", values: items.map((o) => STATUS_LABEL[o.status]) },
    { label: "Opens", values: items.map((o) => day(o.opensAt, o.timezone)) },
    { label: "Deadline", values: items.map((o) => (o.rolling ? "Rolling (no fixed deadline)" : day(o.closesAt, o.timezone))) },
    { label: "Days left", values: items.map((o) => (o.daysLeft === null ? null : o.daysLeft <= 0 ? "Closes today" : `${o.daysLeft}`)) },
    { label: "Funding", values: items.map((o) => (o.funding === "NOT_STATED" ? null : FUNDING_LABEL[o.funding as keyof typeof FUNDING_LABEL])) },
    { label: "Covers", values: items.map((o) => list(o.coverage.map((c) => COVERAGE_LABEL[c as keyof typeof COVERAGE_LABEL] ?? c))) },
    { label: "Amount, as stated", values: items.map((o) => o.fundingNote) },
    { label: "Fee to apply", values: items.map((o) => (o.hasFee === null ? null : o.hasFee ? o.feeNote || "Yes" : "No fee")) },
    { label: "Selection", values: items.map((o) => SELECTION_LABEL[o.selection as keyof typeof SELECTION_LABEL] ?? null) },
    { label: "Format", values: items.map((o) => (o.importedFrom ? null : FORMAT_LABEL[o.format as keyof typeof FORMAT_LABEL] ?? null)) },
    { label: "Where", values: items.map((o) => o.location) },
    { label: "Open to people from", values: items.map((o) => list(o.eligibleCountries.map(region))) },
    { label: "Career stage", values: items.map((o) => list(o.levels.map((l) => LEVEL_LABEL[l as keyof typeof LEVEL_LABEL] ?? l))) },
    { label: "Subjects", values: items.map((o) => list(o.fields.filter((f) => f !== "any"))) },
    { label: "Languages", values: items.map((o) => list(o.languages.map(lang))) },
    { label: "Eligibility, as stated", values: items.map((o) => o.eligibilityNote) },
    { label: "Listing status", values: items.map((o) => VERIFICATION_LABEL[o.verification as keyof typeof VERIFICATION_LABEL] ?? null) },
    { label: "Last checked", values: items.map((o) => (o.importedFrom ? `Read automatically from ${o.importedFrom.name}` : day(o.lastVerifiedAt, null))) },
  ];

  return (
    <DirectoryPageShell>
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <Link href="/directory" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Knowledge Directory</Link>
        <h1 className="mt-4 flex items-center gap-2 font-display text-3xl tracking-tight sm:text-4xl"><Columns3 className="size-7 text-[var(--royal-500)]" aria-hidden /> Compare opportunities</h1>
        {items.length < 2 ? (
          <div className="mt-8 rounded-2xl border border-dashed border-border p-10 text-center">
            <p className="font-display text-xl">Pick at least two listings to compare</p>
            <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">Use the compare button on any listing. You can compare up to four side by side.</p>
            <Link href="/directory" className="mt-4 inline-block text-sm font-medium text-primary hover:underline">Browse the directory</Link>
          </div>
        ) : (
          <>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">Facts as each organiser published them. Anything an organiser did not state is shown as &ldquo;Not stated&rdquo;. Always confirm the details on the official page before applying.</p>
            <div className="mt-6">
              <CompareTable
                kind="OPP"
                basePath="/directory/compare"
                param="s"
                columns={items.map((o) => ({ ref: o.slug, title: o.title, href: `/directory/${o.slug}`, subtitle: o.organiserName, officialUrl: o.officialUrl, officialLabel: "Official page" }))}
                rows={table}
              />
            </div>
          </>
        )}
      </div>
    </DirectoryPageShell>
  );
}
