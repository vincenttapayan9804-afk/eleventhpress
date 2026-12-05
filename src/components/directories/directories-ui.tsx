import {
  Building2, Users, Landmark, HeartHandshake, FlaskConical, Archive, Database, BookOpen, Lightbulb, Wrench, Telescope, Rocket, TrendingUp, Server, Bot, Briefcase, Globe2, Lock, ArrowUpRight, type LucideIcon,
} from "lucide-react";
import { REGISTRY_METHOD_LABEL, type DirectoryCollection } from "@/lib/directories/collections";

export const COLLECTION_ICON: Record<string, LucideIcon> = {
  organizations: Building2, associations: Users, "think-tanks": Landmark, "ngos-foundations": HeartHandshake, "research-centers": FlaskConical,
  repositories: Archive, datasets: Database, "journals-publishers": BookOpen, "ip-innovation": Lightbulb, "research-tools": Wrench, infrastructure: Telescope,
  accelerators: Rocket, investors: TrendingUp, "enterprise-software": Server, "ai-tools": Bot, "service-providers": Briefcase,
};

export const GROUP_LETTER: Record<string, string> = { institutions: "A", knowledge: "B", business: "C" };

/** Hero backdrop shared with the Knowledge Directory. */
export function PlumBackdrop({ translucent = false }: { translucent?: boolean }) {
  return (
    <>
      {translucent ? (
        <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(60%_80%_at_15%_0%,oklch(0.50_0.18_296/0.55),transparent_60%),radial-gradient(45%_60%_at_95%_20%,oklch(0.78_0.12_80/0.22),transparent_60%),linear-gradient(100deg,oklch(0.2_0.09_292/0.96),oklch(0.22_0.09_292/0.82)_55%,oklch(0.2_0.08_290/0.55))]" />
      ) : (
        <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(60%_80%_at_15%_0%,oklch(0.50_0.18_296/0.55),transparent_60%),radial-gradient(45%_60%_at_95%_20%,oklch(0.78_0.12_80/0.28),transparent_60%),linear-gradient(180deg,oklch(0.24_0.10_292),oklch(0.18_0.07_290))]" />
      )}
      <div aria-hidden className="absolute inset-0 -z-10 opacity-[0.07] [background-image:linear-gradient(white_1px,transparent_1px),linear-gradient(90deg,white_1px,transparent_1px)] [background-size:44px_44px] [mask-image:radial-gradient(70%_70%_at_50%_30%,black,transparent)]" />
    </>
  );
}

export function SourceListedBadge() {
  return (
    <span
      title="Name, link and category taken from the organisation's own website or an open registry. Details not checked in depth: always confirm on the official site."
      className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-[var(--royal-400)]/40 bg-[var(--royal-400)]/10 px-2 py-0.5 text-[11px] font-medium text-[var(--royal-700)] dark:text-[var(--royal-300)]"
    >
      <Globe2 className="size-3" aria-hidden /> Source-listed
    </span>
  );
}

/** What a Premium profile adds. Fields are described, never filled with invented values. */
export function PremiumPanel({ c, compact = false }: { c: DirectoryCollection; compact?: boolean }) {
  return (
    <div className="rounded-2xl border border-[var(--gold-400)]/40 bg-gradient-to-br from-[var(--gold-400)]/10 to-transparent p-5">
      <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-[var(--gold-700)] dark:text-[var(--gold-300)]">
        <Lock className="size-3.5" aria-hidden /> Premium data
      </p>
      <ul className={`mt-3 flex flex-wrap gap-1.5 ${compact ? "" : "sm:gap-2"}`}>
        {c.premium.map((f) => (
          <li key={f} className="rounded-full border bg-background/70 px-2.5 py-1 text-xs">{f}</li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-muted-foreground">
        Premium profiles are being compiled from official sources. A field only appears once it has been sourced. Nothing is estimated or filled in for you.
      </p>
    </div>
  );
}

export function SourcesList({ c }: { c: DirectoryCollection }) {
  return (
    <ul className="mt-4 grid gap-3 sm:grid-cols-2">
      {c.sources.map((s) => (
        <li key={s.name} className="rounded-xl border bg-card p-4">
          <p className="font-medium">
            {s.url ? (
              <a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:underline">
                {s.name} <ArrowUpRight className="size-3.5" aria-hidden />
              </a>
            ) : (
              s.name
            )}
          </p>
          <p className="mt-1 text-xs font-medium text-[var(--royal-600)] dark:text-[var(--royal-300)]">{REGISTRY_METHOD_LABEL[s.method]}</p>
          <p className="mt-1 text-xs text-muted-foreground">{s.licence}</p>
        </li>
      ))}
    </ul>
  );
}
