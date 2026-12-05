import { CheckCircle2, ShieldCheck } from "lucide-react";
import { TrustBadge } from "@/components/directory/directory-ui";
import { ENTRY_FIELDS, directoriesDisclaimer, entryVerificationHelp } from "@/lib/directories/collections";
import type { Verification } from "@/lib/knowledge-directory";

/** The same three honest labels and promises as the Knowledge Directory. */
export function DirectoriesTrust({ publisher }: { publisher: string }) {
  return (
    <section className="mx-auto max-w-6xl px-4 pt-20 sm:px-6" aria-labelledby="dirs-trust">
      <div className="overflow-hidden rounded-3xl border border-border/70 bg-card">
        <div className="grid gap-0 lg:grid-cols-[1.1fr_1fr]">
          <div className="p-6 sm:p-10">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-[var(--gold-600)] dark:text-[var(--gold-300)]"><ShieldCheck className="size-4" /> How we check</p>
            <h2 id="dirs-trust" className="mt-2 font-display text-3xl tracking-tight">Three honest labels</h2>
            <p className="mt-2 text-sm text-muted-foreground">Every entry shows how far it has been checked, so you always know how much to rely on it.</p>
            <div className="mt-6 space-y-3">
              {(["VERIFIED", "SOURCE_LISTED", "COMMUNITY"] as Verification[]).map((v) => (
                <div key={v} className="flex gap-3 rounded-2xl border border-border/60 p-4">
                  <div className="pt-0.5"><TrustBadge v={v} size="md" /></div>
                  <p className="text-sm leading-relaxed text-foreground/80">{entryVerificationHelp(v, publisher)}</p>
                </div>
              ))}
            </div>
            <p className="mt-6 rounded-2xl border border-[var(--gold-400)]/40 bg-[var(--gold-400)]/10 p-4 text-sm leading-relaxed">
              <strong className="font-semibold">Please note:</strong> {directoriesDisclaimer(publisher)}
            </p>
          </div>
          <div className="border-t border-border/70 bg-gradient-to-br from-[var(--royal-50)] to-transparent p-6 sm:p-10 lg:border-l lg:border-t-0">
            <p className="text-sm font-semibold">What every entry shows</p>
            <ul className="mt-4 grid gap-2.5">
              {ENTRY_FIELDS.map((f) => (
                <li key={f} className="flex items-start gap-2.5 text-sm"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-hidden /> {f}</li>
              ))}
            </ul>
            <p className="mt-5 text-xs leading-relaxed text-muted-foreground">If a fact isn&apos;t published by the organisation, we leave it out rather than guess. Premium fields only appear once they have been sourced.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
