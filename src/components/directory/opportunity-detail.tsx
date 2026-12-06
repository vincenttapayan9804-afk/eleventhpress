"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle, ArrowLeft, ArrowUpRight, CalendarPlus, Check, ChevronRight, Clock, Compass, Copy, Flag, Globe2, GraduationCap, Info, Languages, MapPin, Receipt, Share2, Users, Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  COVERAGE_LABEL, FORMAT_LABEL, FUNDING_LABEL, LEVEL_LABEL, SELECTION_LABEL, STATUS_LABEL, areaByKey, directoryDisclaimer, type Verification,
} from "@/lib/knowledge-directory";
import type { PublicOpportunity } from "@/lib/knowledge-directory-server";
import { areaCover } from "@/lib/knowledge-directory-covers";
import { CompareToggle, CompareTray, FollowButton } from "./phase1-ui";
import { organiserQuery } from "@/lib/directory-saves";
import { isUndated, AREA_ICON, Countdown, SaveButton, StatusDot, TrustBadge, verificationHelp, countryName, fmtDate, useNow } from "./directory-ui";

function Fact({ icon: Icon, label, children }: { icon: typeof Clock; label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3 rounded-2xl border border-border/60 bg-card p-4">
      <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[var(--royal-100)] to-[var(--royal-50)] text-[var(--royal-600)] ring-1 ring-[var(--royal-200)]/60">
        <Icon className="size-4" aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{label}</p>
        <div className="mt-0.5 text-sm leading-relaxed">{children}</div>
      </div>
    </div>
  );
}

const notStated = <span className="text-muted-foreground">Not stated by the organiser</span>;

/** The deadline in the organiser's zone, plus the reader's own local time once mounted. */
function DeadlineText({ iso, tz, dateOnly = false }: { iso: string; tz: string | null; dateOnly?: boolean }) {
  const running = useNow() !== null;
  // Imported calls publish a date but not always a time: show only what was published.
  if (dateOnly) return <><span className="font-medium">{fmtDate(iso, tz)}</span> <span className="text-muted-foreground">(exact time on the official page)</span></>;
  let local: string | null = null;
  if (running) {
    const opts = { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" } as const;
    const theirs = new Date(iso).toLocaleString("en-GB", { ...opts, timeZone: tz || "UTC" });
    const mine = new Date(iso).toLocaleString("en-GB", opts);
    if (mine !== theirs) local = new Date(iso).toLocaleString("en-GB", { weekday: "short", ...opts });
  }
  return (
    <>
      <span className="font-medium">{fmtDate(iso, tz, true)}</span>{" "}
      <span className="text-muted-foreground">({(tz || "UTC").replace(/_/g, " ")} time)</span>
      {local && <span className="block text-xs text-muted-foreground">Your time: {local}</span>}
    </>
  );
}

export function OpportunityDetail({ o, related, publisher }: { o: PublicOpportunity; related: PublicOpportunity[]; publisher: string }) {
  const area = areaByKey(o.area);
  const Icon = AREA_ICON[o.area] ?? Compass;
  const [copied, setCopied] = useState(false);
  const closed = o.status === "CLOSED";
  const suspended = o.status === "SUSPENDED";
  const hasDate = !!(o.startsAt || o.closesAt);

  async function share() {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: o.title, url });
        return;
      } catch {
        /* cancelled: fall through to copy */
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success("Link copied");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Couldn't copy the link");
    }
  }

  const countries =
    o.eligibleCountries.length === 0 ? null
    : o.eligibleCountries.includes("WORLDWIDE") ? "Open worldwide"
    : o.eligibleCountries.map(countryName).join(", ");

  return (
    <div className="pb-20">
      {/* ── Header ──────────────────────────────────────────────────────── */}
      <section className="relative isolate overflow-hidden border-b border-border/60 bg-gradient-to-b from-[var(--royal-50)] to-background">
        <div aria-hidden className="absolute -right-24 -top-24 -z-10 size-96 rounded-full bg-[var(--royal-200)]/40 blur-3xl" />
        <div aria-hidden className="absolute -left-20 top-10 -z-10 size-72 rounded-full bg-[var(--gold-300)]/25 blur-3xl" />
        <div className="mx-auto max-w-6xl px-4 pb-10 pt-8 sm:px-6">
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
            <Link href="/directory" className="inline-flex items-center gap-1 hover:text-primary"><ArrowLeft className="size-3.5" /> Knowledge Directory</Link>
            <ChevronRight className="size-3" aria-hidden />
            <Link href={`/directory?area=${o.area}#results`} className="hover:text-primary">{area?.label ?? o.area}</Link>
          </nav>

          <Link href={`/directory?area=${o.area}#results`} className="group relative isolate mt-5 block h-36 overflow-hidden rounded-3xl text-white shadow-[0_20px_50px_-30px_oklch(0.25_0.1_293/0.8)] sm:h-48">
            <img src={areaCover(o.area)} alt="" width={1600} height={900} decoding="async" className="absolute inset-0 -z-10 size-full object-cover transition duration-700 group-hover:scale-[1.03] motion-reduce:transition-none" />
            <span aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-r from-[oklch(0.17_0.07_293/0.9)] via-[oklch(0.2_0.08_293/0.55)] to-transparent" />
            <span className="flex h-full flex-col justify-end gap-1 p-5 sm:p-7">
              <span className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[oklch(0.86_0.11_85)]"><Icon className="size-3.5" aria-hidden /> Area</span>
              <span className="max-w-xl font-display text-lg leading-snug [text-wrap:balance] sm:text-2xl">{area?.label ?? o.area}</span>
            </span>
          </Link>

          <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_340px] lg:items-start">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-2 rounded-full border border-[var(--royal-200)] bg-background/70 px-3 py-1 text-xs font-medium text-[var(--royal-700)] backdrop-blur">
                  <Icon className="size-3.5" aria-hidden /> {o.subtype || area?.label}
                </span>
                <TrustBadge v={o.verification} size="md" />
              </div>
              <h1 className="mt-4 font-display text-3xl leading-tight tracking-tight sm:text-5xl">{o.title}</h1>
              <p className="mt-3 text-lg text-muted-foreground">
                {o.organiserUrl ? (
                  <a href={o.organiserUrl} target="_blank" rel="noopener" className="font-medium text-foreground underline-offset-4 hover:underline">{o.organiserName}</a>
                ) : (
                  <span className="font-medium text-foreground">{o.organiserName}</span>
                )}
              </p>
              <p className="mt-5 max-w-2xl text-base leading-relaxed text-foreground/85">{o.summary}</p>
            </div>

            {/* Action card */}
            <aside className="rounded-3xl border border-border/70 bg-card/90 p-5 shadow-[0_20px_50px_-25px_oklch(0.38_0.18_295/0.45)] backdrop-blur lg:sticky lg:top-24">
              <div className="flex items-center gap-2">
                <StatusDot status={o.status === "OPEN" && isUndated(o) ? "TBC" : o.status} />
                <span className="text-sm font-semibold">{o.status === "OPEN" && isUndated(o) ? "Dates vary" : STATUS_LABEL[o.status]}</span>
                <span className="ml-auto"><Countdown closesAt={o.closesAt} rolling={o.rolling} status={o.status} tz={o.timezone} startsAt={o.startsAt} /></span>
              </div>
              {o.closesAt && !o.rolling && (
                <p className="mt-3 text-sm"><span className="text-muted-foreground">Deadline </span><DeadlineText iso={o.closesAt} tz={o.timezone} dateOnly={!!o.importedFrom} /></p>
              )}
              {suspended ? (
                <p className="mt-4 flex gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm"><AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" /> This listing is suspended while we check it. Please don&apos;t apply until it&apos;s restored.</p>
              ) : (
                <Button asChild size="lg" className={`mt-4 h-12 w-full gap-2 text-base font-semibold ${closed ? "" : "text-white bg-gradient-to-r from-[oklch(0.42_0.18_295)] to-[oklch(0.36_0.16_294)] hover:from-[oklch(0.50_0.18_296)] hover:to-[oklch(0.42_0.18_295)]"}`} variant={closed ? "outline" : "default"}>
                  <a href={o.officialUrl} target="_blank" rel="noopener" data-testid="kd-apply">
                    {closed ? "View on official site" : "Apply on the official site"} <ArrowUpRight className="size-4" />
                  </a>
                </Button>
              )}
              <div className="mt-2 grid grid-cols-3 gap-2">
                <SaveButton variant="full" item={{ slug: o.slug, title: o.title, organiserName: o.organiserName, closesAt: o.closesAt, rolling: o.rolling, timezone: o.timezone }} />
                <Button variant="outline" className="h-10 gap-1.5" onClick={share}>{copied ? <Check className="size-4" /> : <Share2 className="size-4" />} Share</Button>
                {hasDate ? (
                  <Button asChild variant="outline" className="h-10 gap-1.5"><a href={`/directory/${o.slug}/calendar.ics`} download><CalendarPlus className="size-4" /> Calendar</a></Button>
                ) : (
                  <Button variant="outline" className="h-10 gap-1.5" onClick={() => navigator.clipboard?.writeText(o.officialUrl).then(() => toast.success("Official link copied"))}><Copy className="size-4" /> Link</Button>
                )}
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <FollowButton query={organiserQuery(o.organiserName, o.organiserUrl)} name={o.organiserName} />
                <CompareToggle kind="OPP" variant="full" item={{ ref: o.slug, title: o.title }} />
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">Follow to get an email when {o.organiserName} has a new opportunity listed here.</p>
              <p className="mt-4 text-[11px] leading-relaxed text-muted-foreground">
                You apply directly with {o.organiserName}. {publisher} never charges a fee to apply and never asks for payment details.
              </p>
            </aside>
          </div>
        </div>
      </section>

      {closed && (
        <div className="mx-auto mt-6 max-w-6xl px-4 sm:px-6">
          <p className="flex items-center gap-2 rounded-2xl border border-border bg-muted/50 p-4 text-sm"><Info className="size-4 shrink-0" /> This round has closed. Many programmes run every year, so check the official site for the next one.</p>
        </div>
      )}

      {/* ── Facts ───────────────────────────────────────────────────────── */}
      <div className="mx-auto mt-10 grid max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-10">
          <section aria-labelledby="kd-facts">
            <h2 id="kd-facts" className="font-display text-2xl tracking-tight">Key facts</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Fact icon={Clock} label="Dates">
                {o.rolling ? "Rolling: apply any time" : o.closesAt ? <>Closes <DeadlineText iso={o.closesAt} tz={o.timezone} dateOnly={!!o.importedFrom} /></> : null}
                {o.opensAt && <span className="block">Opens {fmtDate(o.opensAt, o.timezone)}</span>}
                {o.startsAt && <span className="block">Takes place {fmtDate(o.startsAt, o.timezone, true)}{o.endsAt ? ` to ${fmtDate(o.endsAt, o.timezone)}` : ""}</span>}
                {!o.rolling && !o.closesAt && !o.startsAt && !o.opensAt && notStated}
              </Fact>
              <Fact icon={Wallet} label="Funding">
                <span className="font-medium">{FUNDING_LABEL[o.funding as keyof typeof FUNDING_LABEL]}</span>
                {o.fundingNote && <span className="block">{o.fundingNote}</span>}
                {o.coverage.length > 0 && (
                  <span className="mt-1.5 flex flex-wrap gap-1">
                    {o.coverage.map((c) => <span key={c} className="rounded-md bg-emerald-500/10 px-1.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">{COVERAGE_LABEL[c as keyof typeof COVERAGE_LABEL] ?? c}</span>)}
                  </span>
                )}
              </Fact>
              <Fact icon={Globe2} label="Who can apply">{countries ?? notStated}</Fact>
              <Fact icon={GraduationCap} label="Level">{o.levels.length ? o.levels.map((l) => LEVEL_LABEL[l as keyof typeof LEVEL_LABEL] ?? l).join(", ") : notStated}</Fact>
              {!o.importedFrom && (
                <Fact icon={MapPin} label="Format">
                  {FORMAT_LABEL[o.format as keyof typeof FORMAT_LABEL]}
                  {o.location && <span className="block text-muted-foreground">{o.location}</span>}
                </Fact>
              )}
              <Fact icon={Users} label="Selection">{SELECTION_LABEL[o.selection as keyof typeof SELECTION_LABEL]}</Fact>
              <Fact icon={Receipt} label="Participation fee">
                {o.hasFee === null ? notStated : o.hasFee ? <>Yes{o.feeNote ? `: ${o.feeNote}` : ""}</> : "No fee"}
              </Fact>
              {o.languages.length > 0 && (
                <Fact icon={Languages} label="Languages">
                  {o.languages.map((l) => { try { return new Intl.DisplayNames(["en"], { type: "language" }).of(l) ?? l; } catch { return l; } }).join(", ")}
                </Fact>
              )}
            </div>
          </section>

          {o.eligibilityNote && (
            <section aria-labelledby="kd-elig">
              <h2 id="kd-elig" className="font-display text-2xl tracking-tight">Eligibility</h2>
              <p className="mt-3 whitespace-pre-line leading-relaxed text-foreground/85">{o.eligibilityNote}</p>
            </section>
          )}

          <section aria-labelledby="kd-apply">
            <h2 id="kd-apply" className="font-display text-2xl tracking-tight">How to apply</h2>
            <p className="mt-3 whitespace-pre-line leading-relaxed text-foreground/85">{o.howToApply || `Follow the instructions on ${o.organiserName}'s official page.`}</p>
            <a href={o.officialUrl} target="_blank" rel="noopener" className="mt-3 inline-flex items-center gap-1 break-all text-sm font-medium text-primary hover:underline">
              {o.officialUrl.replace(/^https?:\/\//, "").replace(/\/$/, "")} <ArrowUpRight className="size-3.5 shrink-0" />
            </a>
          </section>

          {o.fields.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {o.fields.map((f) => <Link key={f} href={`/directory?q=${encodeURIComponent(f)}#results`} className="rounded-full border border-border px-2.5 py-1 text-xs hover:border-primary/40 hover:text-primary">#{f}</Link>)}
            </div>
          )}
        </div>

        {/* ── Trust panel ───────────────────────────────────────────────── */}
        <aside className="space-y-4">
          <div className="rounded-2xl border border-border/70 bg-card p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">About this listing</p>
            <div className="mt-3"><TrustBadge v={o.verification} size="md" /></div>
            {o.importedFrom ? (
              <p className="mt-2 text-sm leading-relaxed text-foreground/80">
                Read automatically from{" "}
                <a href={o.importedFrom.url} target="_blank" rel="noopener" className="font-medium text-primary hover:underline">{o.importedFrom.name}</a>, {o.importedFrom.describe ?? "an official public funding service"}. Not checked by hand. The title, reference and dates are the organiser&apos;s; the summary is ours. Always confirm
                eligibility and the exact closing time on the official page. {o.importedFrom.name} is not affiliated with {publisher} and does not endorse it.
              </p>
            ) : (
              <p className="mt-2 text-sm leading-relaxed text-foreground/80">{verificationHelp(o.verification as Verification, publisher)}</p>
            )}
            <dl className="mt-4 space-y-1.5 text-sm">
              {o.lastVerifiedAt && (
                <div className="flex justify-between gap-3"><dt className="text-muted-foreground">{o.importedFrom ? "Last read" : "Last checked"}</dt><dd className="font-medium">{fmtDate(o.lastVerifiedAt, null)}</dd></div>
              )}
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Last updated</dt><dd className="font-medium">{fmtDate(o.updatedAt, null)}</dd></div>
              {o.evidenceUrl && (
                <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Checked against</dt><dd><a href={o.evidenceUrl} target="_blank" rel="noopener" className="font-medium text-primary hover:underline">Organiser page</a></dd></div>
              )}
            </dl>
          </div>
          <p className="rounded-2xl border border-[var(--gold-400)]/40 bg-[var(--gold-400)]/10 p-4 text-xs leading-relaxed">{directoryDisclaimer(publisher)}</p>
          <a href="/contact" className="flex w-full items-center gap-2 rounded-2xl border border-border/70 p-4 text-left text-sm transition hover:border-primary/40">
            <Flag className="size-4 text-muted-foreground" aria-hidden />
            <span><span className="font-medium">Something wrong or out of date?</span><span className="block text-xs text-muted-foreground">Tell us and {publisher} will re-check it.</span></span>
          </a>
        </aside>
      </div>

      {related.length > 0 && (
        <section className="mx-auto mt-16 max-w-6xl px-4 sm:px-6" aria-labelledby="kd-related">
          <h2 id="kd-related" className="font-display text-2xl tracking-tight">More in {area?.label}</h2>
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            {related.map((r) => (
              <Link key={r.id} href={`/directory/${r.slug}`} className="group rounded-2xl border border-border/70 bg-card p-4 transition hover:-translate-y-0.5 hover:border-[var(--royal-300)]/60 hover:shadow-md motion-reduce:hover:translate-y-0">
                <p className="font-medium leading-snug group-hover:text-primary">{r.title}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{r.organiserName}</p>
                <div className="mt-3 flex items-center justify-between"><Countdown closesAt={r.closesAt} rolling={r.rolling} status={r.status} tz={r.timezone} startsAt={r.startsAt} /><TrustBadge v={r.verification} /></div>
              </Link>
            ))}
          </div>
        </section>
      )}
      <CompareTray kind="OPP" />
    </div>
  );
}
