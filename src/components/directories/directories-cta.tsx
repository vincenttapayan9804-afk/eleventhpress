"use client";

import { BadgeCheck, Code2, MessageSquarePlus, Rss } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SuggestEntryDialog } from "./directories-client";

export function DirectoriesCta({ publisher, directories, defaultDirectory }: { publisher: string; directories: [string, string][]; defaultDirectory?: string }) {
  return (
    <section className="mx-auto max-w-6xl px-4 pt-20 sm:px-6">
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[oklch(0.36_0.16_294)] via-[oklch(0.30_0.13_293)] to-[oklch(0.24_0.10_292)] p-8 text-white sm:p-12">
        <div aria-hidden className="pointer-events-none absolute -bottom-24 -right-10 size-72 rounded-full bg-[var(--gold-400)]/25 blur-3xl" />
        <div className="relative grid gap-6 lg:grid-cols-[1.4fr_1fr] lg:items-center">
          <div>
            <h2 className="font-display text-3xl tracking-tight sm:text-4xl">Know an organisation others should find?</h2>
            <p className="mt-2 max-w-xl text-white/75">Suggest it in under a minute. {publisher} checks every suggestion against the official website before it&apos;s published. It&apos;s free, always.</p>
          </div>
          <div className="flex flex-wrap gap-2 lg:justify-end">
            <SuggestEntryDialog
              publisher={publisher}
              directories={directories}
              defaultDirectory={defaultDirectory}
              trigger={<Button size="lg" className="gap-2 bg-[var(--gold-400)] font-semibold text-[oklch(0.24_0.10_292)] hover:bg-[var(--gold-300)]"><MessageSquarePlus className="size-4" /> Suggest an organisation</Button>}
            />
            <Button asChild size="lg" variant="ghost" className="gap-2 text-white hover:bg-white/10 hover:text-white">
              <a href="/directories/feed.xml"><Rss className="size-4" /> Follow (RSS)</a>
            </Button>
            <Button asChild size="lg" variant="ghost" className="gap-2 text-white hover:bg-white/10 hover:text-white">
              <a href="/api/directories" target="_blank" rel="noopener"><Code2 className="size-4" /> Open data API</a>
            </Button>
            <Button asChild size="lg" variant="ghost" className="gap-2 text-white hover:bg-white/10 hover:text-white">
              <a href="/directories/sources"><BadgeCheck className="size-4" /> Our sources</a>
            </Button>
          </div>
        </div>
        <p className="relative mt-6 flex items-center gap-1.5 text-xs text-white/60"><BadgeCheck className="size-3.5" aria-hidden /> No paid placement. No fees. No tracking of what you save.</p>
      </div>
    </section>
  );
}
