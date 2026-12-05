import type { Metadata } from "next";
import { ArrowLeft, ArrowUpRight, BadgeCheck, Hand, Rss } from "lucide-react";
import { db } from "@/lib/db";
import { getCurrentTenant } from "@/lib/tenant";
import { resourceBrandFor } from "@/lib/resources/tenant-brand-server";
import { searchDescription, searchTitle } from "@/lib/seo-text";
import { ensureCatalogue } from "@/lib/knowledge-directory-server";
import { AUTOMATION_LABEL, METHOD_LABEL, REGISTER_GROUPS, SOURCE_REGISTER } from "@/lib/directory-source-register";
import { DirectoryPageShell } from "@/components/directory/directory-shell";

/** GET /directory/sources — the public source register: where listings come from and how. */
export const dynamic = "force-dynamic";

const DESCRIPTION =
  "The official sources behind the Knowledge Directory, and how each one is used. We only read a source automatically when it publishes an official API or feed.";

export async function generateMetadata(): Promise<Metadata> {
  const brand = await resourceBrandFor(await getCurrentTenant().catch(() => null));
  return {
    title: searchTitle("Our sources: Open International Knowledge Directory", [brand.shortName]),
    description: searchDescription(DESCRIPTION),
    alternates: { canonical: `${brand.baseUrl}/directory/sources` },
  };
}

export default async function DirectorySourcesPage() {
  await ensureCatalogue();
  const keys = SOURCE_REGISTER.flatMap((s) => (s.listingKey ? [s.listingKey] : []));
  const rows = await db.opportunity
    .findMany({ where: { starterKey: { in: keys }, publishState: "PUBLISHED" }, select: { starterKey: true, slug: true } })
    .catch((): { starterKey: string | null; slug: string }[] => []);
  const slugOf = new Map(rows.map((r) => [r.starterKey, r.slug]));
  const feeds = SOURCE_REGISTER.filter((s) => s.automation === "FEED_AVAILABLE").length;

  return (
    <DirectoryPageShell>
      <div className="mx-auto max-w-6xl px-4 pb-20 pt-10 sm:px-6">
        <a href="/directory" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden /> Knowledge Directory
        </a>
        <h1 className="mt-4 font-display text-4xl tracking-tight sm:text-5xl">Our sources</h1>
        <p className="mt-3 max-w-3xl text-lg text-muted-foreground">
          These are the official sources we start from. It is a working list, not a claim that every organisation offers an open feed or API, and not a sign
          that any of them endorses this directory.
        </p>

        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border bg-card p-5">
            <p className="font-display text-3xl">{SOURCE_REGISTER.length}</p>
            <p className="text-sm text-muted-foreground">sources registered</p>
          </div>
          <div className="rounded-2xl border bg-card p-5">
            <p className="flex items-center gap-2 font-display text-3xl"><Rss className="size-6 text-[var(--royal-500)]" aria-hidden /> {feeds}</p>
            <p className="text-sm text-muted-foreground">publish an official API or feed</p>
          </div>
          <div className="rounded-2xl border bg-card p-5">
            <p className="flex items-center gap-2 font-display text-3xl"><Hand className="size-6 text-[var(--gold-500)]" aria-hidden /> {SOURCE_REGISTER.length - feeds}</p>
            <p className="text-sm text-muted-foreground">curated by hand from their official pages</p>
          </div>
        </div>

        <div className="mt-6 rounded-2xl border border-[var(--gold-400)]/40 bg-[var(--gold-400)]/10 p-5 text-sm leading-relaxed">
          <p className="font-semibold">How we use them</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-muted-foreground">
            <li>We only read a source automatically when the organisation publishes an official API or feed, and only within its terms.</li>
            <li>A public website is not treated as permission to copy its content automatically. Sources without an official feed are curated by hand from their official opportunity pages.</li>
            <li>Once a day we check that each listing&apos;s official link still opens, and we hide listings whose page has gone. We don&apos;t copy anything from those pages.</li>
            <li>OpenAlex and Crossref hold research metadata, not opportunity announcements. We use them to add detail, never as a source of listings.</li>
          </ul>
        </div>

        {REGISTER_GROUPS.map((g) => {
          const list = SOURCE_REGISTER.filter((s) => s.group === g.key);
          if (!list.length) return null;
          return (
            <section key={g.key} id={g.key} className="mt-12 scroll-mt-24">
              <h2 className="font-sans text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">{g.label}</h2>
              <div className="mt-3 overflow-x-auto rounded-2xl border">
                <table className="w-full min-w-[640px] text-left text-sm" style={{ tableLayout: "fixed" }}>
                  <colgroup><col style={{ width: "28%" }} /><col style={{ width: "27%" }} /><col style={{ width: "18%" }} /><col style={{ width: "27%" }} /></colgroup>
                  <thead className="bg-muted/50 text-xs text-muted-foreground">
                    <tr>
                      <th className="px-4 py-2.5 font-medium">Source</th>
                      <th className="px-4 py-2.5 font-medium">Opportunity focus</th>
                      <th className="px-4 py-2.5 font-medium">What they offer</th>
                      <th className="px-4 py-2.5 font-medium">How we use it</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {list.map((s) => {
                      const slug = s.listingKey ? slugOf.get(s.listingKey) : undefined;
                      return (
                        <tr key={s.key} className="align-top">
                          <td className="px-4 py-3">
                            <a href={s.page} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium hover:underline">
                              {s.name} <ArrowUpRight className="size-3.5 opacity-60" aria-hidden />
                            </a>
                            {slug && <a href={`/directory/${slug}`} className="mt-0.5 block text-xs text-primary hover:underline">See our listing</a>}
                          </td>
                          <td className="px-4 py-3 text-muted-foreground">{s.focus}</td>
                          <td className="px-4 py-3">
                            <span>{METHOD_LABEL[s.method]}</span>
                            {s.links?.map((l) => (
                              <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer" className="mt-0.5 block text-xs text-primary hover:underline">{l.label}</a>
                            ))}
                          </td>
                          <td className="px-4 py-3">
                            <span className={s.automation === "FEED_AVAILABLE" ? "text-[var(--royal-600)] dark:text-[var(--royal-300)]" : ""}>
                              {s.use === "ENRICHMENT" ? "Adds detail only" : AUTOMATION_LABEL[s.automation]}
                            </span>
                            {s.note && <p className="mt-1 text-xs text-muted-foreground">{s.note}</p>}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          );
        })}

        <p className="mt-12 flex items-center gap-1.5 text-xs text-muted-foreground">
          <BadgeCheck className="size-3.5" aria-hidden /> Names are used only to identify sources. We are not affiliated with or endorsed by any of these organisations. Register checked on 5 December 2026.
        </p>
      </div>
    </DirectoryPageShell>
  );
}
