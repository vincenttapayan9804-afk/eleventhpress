import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import { getCurrentTenant } from "@/lib/tenant";
import { resourceBrandFor } from "@/lib/resources/tenant-brand-server";
import { searchDescription, searchTitle } from "@/lib/seo-text";
import { DIRECTORY_COLLECTIONS, DIRECTORY_GROUPS, collectionsInGroup } from "@/lib/directories/collections";
import { DirectoryPageShell } from "@/components/directory/directory-shell";
import { GROUP_LETTER, SourcesList } from "@/components/directories/directories-ui";

export const dynamic = "force-dynamic";

const DESCRIPTION = "The official registries and websites behind the Global Directories, and how each one may be used.";

export async function generateMetadata(): Promise<Metadata> {
  const brand = await resourceBrandFor(await getCurrentTenant().catch(() => null));
  return { title: searchTitle("Our sources: Global Directories", [brand.shortName]), description: searchDescription(DESCRIPTION), alternates: { canonical: `${brand.baseUrl}/directories/sources` } };
}

export default function DirectoriesSourcesPage() {
  const registries = new Set(DIRECTORY_COLLECTIONS.flatMap((c) => c.sources.filter((s) => s.url).map((s) => s.name))).size;
  return (
    <DirectoryPageShell>
      <div className="mx-auto max-w-6xl px-4 pb-20 pt-10 sm:px-6">
        <a href="/directories" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" aria-hidden /> Global Directories</a>
        <h1 className="mt-4 font-display text-4xl tracking-tight sm:text-5xl">Our sources</h1>
        <p className="mt-3 max-w-3xl text-lg text-muted-foreground">
          {registries} registries and the organisations&apos; own websites. For sources without an official API or data download, we use their official pages and curate by hand. We do not assume that a public website allows automated extraction. None of these sources endorses these directories.
        </p>
        {DIRECTORY_GROUPS.map((g) => (
          <section key={g.key} className="mt-12">
            <h2 className="font-display text-2xl tracking-tight"><span className="text-[var(--gold-600)] dark:text-[var(--gold-300)]">{GROUP_LETTER[g.key]})</span> {g.label}</h2>
            {collectionsInGroup(g.key).map((c) => (
              <div key={c.key} id={c.key} className="mt-6 scroll-mt-24">
                <h3 className="font-semibold"><a href={`/directories/${c.key}`} className="hover:underline">{c.title}</a></h3>
                <SourcesList c={c} />
              </div>
            ))}
          </section>
        ))}
      </div>
    </DirectoryPageShell>
  );
}
