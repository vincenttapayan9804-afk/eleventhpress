"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  AlertTriangle, Archive, BadgeCheck, CheckCircle2, Circle, Compass, ExternalLink, Globe2, Loader2, PauseCircle, Plus, RefreshCw, Search, Send, MessageSquarePlus, Trash2, XCircle,
} from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import {
  COVERAGE, COVERAGE_LABEL, DIRECTORY_AREAS, FORMAT, FORMAT_LABEL, FUNDING, FUNDING_LABEL, LEVELS, LEVEL_LABEL, SELECTION, SELECTION_LABEL,
  STATUS_LABEL, VERIFICATION_LABEL, areaByKey, deadlineToUtc, missingFields, utcToZoned, verifyIssues, zonedToUtc,
  type Verification,
} from "@/lib/knowledge-directory";
import type { AdminOpportunity } from "@/lib/knowledge-directory-server";

/**
 * Knowledge Directory review desk (Platform Administration).
 * Checkers work through queues, complete each listing against the
 * governance checklist and choose how it goes live. "Officially verified"
 * unlocks only when the checklist is complete and an evidence link is set;
 * the server enforces the same rule.
 */

const QUEUES = [
  { key: "review", label: "To review" },
  { key: "submissions", label: "Suggestions" },
  { key: "published", label: "Live" },
  { key: "recheck", label: "Re-check due" },
  { key: "closed", label: "Deadline passed" },
  { key: "suspended", label: "Suspended" },
  { key: "rejected", label: "Rejected & archived" },
  { key: "all", label: "All" },
] as const;

interface DeskData {
  queue: string;
  counts: Record<string, number>;
  items: AdminOpportunity[];
  startersAvailable: number;
}

type Form = {
  title: string; summary: string; howToApply: string; area: string; areas: string[]; subtype: string;
  funding: string; selection: string; format: string; coverage: string[]; fundingNote: string; hasFee: "" | "yes" | "no"; feeNote: string;
  organiserName: string; organiserUrl: string; organiserRorId: string; officialUrl: string; sourceUrl: string;
  eligibleCountries: string; eligibilityNote: string; levels: string[]; fields: string; languages: string; location: string;
  opensAt: string; closesAt: string; rolling: boolean; timezone: string; startsAt: string; endsAt: string;
  evidenceUrl: string; checkNote: string;
};

const EMPTY: Form = {
  title: "", summary: "", howToApply: "", area: "scholarships", areas: [], subtype: "", funding: "NOT_STATED", selection: "COMPETITIVE", format: "IN_PERSON",
  coverage: [], fundingNote: "", hasFee: "", feeNote: "", organiserName: "", organiserUrl: "", organiserRorId: "", officialUrl: "", sourceUrl: "",
  eligibleCountries: "", eligibilityNote: "", levels: [], fields: "", languages: "", location: "", opensAt: "", closesAt: "", rolling: false,
  timezone: "", startsAt: "", endsAt: "", evidenceUrl: "", checkNote: "",
};

function toForm(o: AdminOpportunity): Form {
  const tz = o.timezone;
  return {
    title: o.title, summary: o.summary, howToApply: o.howToApply ?? "", area: o.area, areas: o.areas, subtype: o.subtype ?? "",
    funding: o.funding, selection: o.selection, format: o.format, coverage: o.coverage, fundingNote: o.fundingNote ?? "",
    hasFee: o.hasFee === null ? "" : o.hasFee ? "yes" : "no", feeNote: o.feeNote ?? "",
    organiserName: o.organiserName, organiserUrl: o.organiserUrl ?? "", organiserRorId: o.organiserRorId ?? "", officialUrl: o.officialUrl, sourceUrl: o.sourceUrl ?? "",
    eligibleCountries: o.eligibleCountries.join(", "), eligibilityNote: o.eligibilityNote ?? "", levels: o.levels, fields: o.fields.join(", "),
    languages: o.languages.join(", "), location: o.location ?? "",
    opensAt: o.opensAt ? utcToZoned(o.opensAt, tz) : "", closesAt: o.closesAt ? utcToZoned(o.closesAt, tz) : "", rolling: o.rolling, timezone: tz ?? "",
    startsAt: o.startsAt ? utcToZoned(o.startsAt, tz, true) : "", endsAt: o.endsAt ? utcToZoned(o.endsAt, tz, true) : "",
    evidenceUrl: o.evidenceUrl ?? "", checkNote: o.checkNote ?? "",
  };
}

const list = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);

function toPayload(f: Form) {
  const tz = f.timezone.trim() || null;
  return {
    title: f.title, summary: f.summary, howToApply: f.howToApply || null, area: f.area, areas: f.areas.filter((a) => a !== f.area), subtype: f.subtype || null,
    funding: f.funding, selection: f.selection, format: f.format, coverage: f.coverage, fundingNote: f.fundingNote || null,
    hasFee: f.hasFee === "" ? null : f.hasFee === "yes", feeNote: f.feeNote || null,
    organiserName: f.organiserName, organiserUrl: f.organiserUrl || null, organiserRorId: f.organiserRorId || null, officialUrl: f.officialUrl, sourceUrl: f.sourceUrl || null,
    eligibleCountries: list(f.eligibleCountries).map((c) => c.toUpperCase()), eligibilityNote: f.eligibilityNote || null, levels: f.levels,
    fields: list(f.fields).map((x) => x.toLowerCase()), languages: list(f.languages).map((x) => x.toLowerCase()), location: f.location || null,
    opensAt: f.opensAt ? zonedToUtc(f.opensAt, tz).toISOString() : null,
    closesAt: f.closesAt ? deadlineToUtc(f.closesAt, tz).toISOString() : null,
    rolling: f.rolling, timezone: tz,
    startsAt: f.startsAt ? zonedToUtc(f.startsAt, tz).toISOString() : null,
    endsAt: f.endsAt ? zonedToUtc(f.endsAt, tz).toISOString() : null,
    evidenceUrl: f.evidenceUrl || null, checkNote: f.checkNote || null,
  };
}

const STATE_STYLE: Record<string, string> = {
  DRAFT: "bg-muted text-muted-foreground",
  PUBLISHED: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  SUSPENDED: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  REJECTED: "bg-rose-500/15 text-rose-700 dark:text-rose-300",
  ARCHIVED: "bg-muted text-muted-foreground",
};
const STATE_LABEL: Record<string, string> = { DRAFT: "Draft", PUBLISHED: "Live", SUSPENDED: "Suspended", REJECTED: "Rejected", ARCHIVED: "Archived" };

export function VerificationPill({ v }: { v: string }) {
  const cls =
    v === "VERIFIED" ? "border-emerald-500/40 text-emerald-700 dark:text-emerald-300"
    : v === "SOURCE_LISTED" ? "border-[var(--royal-400)]/50 text-[var(--royal-700)]"
    : "border-amber-500/40 text-amber-700 dark:text-amber-300";
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${cls}`}>
      {v === "VERIFIED" ? <BadgeCheck className="size-3" aria-hidden /> : v === "SOURCE_LISTED" ? <Globe2 className="size-3" aria-hidden /> : <MessageSquarePlus className="size-3" aria-hidden />}
      {VERIFICATION_LABEL[v as Verification] ?? v}
    </span>
  );
}

const selectCls =
  "h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:bg-input/30";

function Field({ label, hint, children, wide }: { label: string; hint?: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className={`space-y-1.5 ${wide ? "sm:col-span-2" : ""}`}>
      <Label className="text-xs font-medium">{label}</Label>
      {children}
      {hint && <p className="text-[11px] leading-snug text-muted-foreground">{hint}</p>}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="rounded-xl border border-border/70 p-4">
      <legend className="px-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--royal-600)]">{title}</legend>
      <div className="grid gap-3 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

function Chips<T extends string>({ options, labels, value, onChange }: { options: readonly T[]; labels: Record<T, string>; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => {
        const on = value.includes(o);
        return (
          <button
            key={o}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(on ? value.filter((x) => x !== o) : [...value, o])}
            className={`rounded-full border px-2.5 py-1 text-xs transition ${on ? "border-primary bg-primary text-primary-foreground" : "border-border hover:border-primary/50"}`}
          >
            {labels[o]}
          </button>
        );
      })}
    </div>
  );
}

function Editor({ item, onClose, onSaved }: { item: AdminOpportunity | "new"; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState<Form>(item === "new" ? EMPTY : toForm(item));
  const [busy, setBusy] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((p) => ({ ...p, [k]: v }));
  const isNew = item === "new";
  const area = areaByKey(f.area);

  // Live checklist from the form as typed, using the same rules as the server.
  const check = useMemo(() => {
    const p = toPayload(f);
    const input = { ...p, title: p.title, summary: p.summary, organiserName: p.organiserName, officialUrl: p.officialUrl,
      closesAt: p.closesAt ? new Date(p.closesAt) : null, startsAt: p.startsAt ? new Date(p.startsAt) : null };
    return { missing: missingFields(input), verify: verifyIssues(input) };
  }, [f]);
  const pct = Math.round(((8 - check.missing.length) / 8) * 100);

  async function run(action: string, extra: Record<string, unknown> = {}) {
    setBusy(action);
    try {
      if (isNew) {
        await apiFetch("/api/admin/knowledge-directory", { method: "POST", body: JSON.stringify({ data: toPayload(f), ...extra }) });
        toast.success("Saved as a draft");
      } else {
        await apiFetch(`/api/admin/knowledge-directory/${item.id}`, { method: "PATCH", body: JSON.stringify({ action, data: toPayload(f), reason: reason || undefined, ...extra }) });
        toast.success(
          action === "verify" ? "Marked as officially verified and live" : action === "publish" ? "Published" : action === "save" ? "Saved" : "Updated",
        );
      }
      onSaved();
      if (action !== "save") onClose();
    } catch (e) {
      const err = e as Error & { status?: number; body?: { issues?: unknown[]; duplicate?: { title: string; slug: string } } };
      if (err.status === 409 && err.body?.duplicate) {
        if (confirm(`"${err.body.duplicate.title}" looks like the same opportunity. Save anyway?`)) return run(action, { force: true });
      } else {
        const issues = (err.body?.issues ?? []) as Array<string | { path?: string[]; message?: string }>;
        const detail = issues.slice(0, 3).map((i) => (typeof i === "string" ? i : `${i.path?.join(".") ?? ""}: ${i.message}`)).join(" · ");
        toast.error(detail ? `${err.message}: ${detail}` : err.message);
      }
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    if (isNew || !confirm("Delete this listing for good?")) return;
    setBusy("delete");
    try {
      await apiFetch(`/api/admin/knowledge-directory/${item.id}`, { method: "DELETE" });
      toast.success("Deleted");
      onSaved();
      onClose();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  const live = !isNew && item.publishState === "PUBLISHED";

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_280px]">
      <div className="space-y-4">
        <Section title="The opportunity">
          <Field label="Title" wide><Input value={f.title} onChange={(e) => set("title", e.target.value)} placeholder="e.g. Chevening Scholarships 2027/28" /></Field>
          <Field label="Summary" hint="One or two plain sentences: what it is and who it's for (20–600 characters)." wide>
            <Textarea rows={3} value={f.summary} onChange={(e) => set("summary", e.target.value)} />
          </Field>
          <Field label="Main area">
            <select className={selectCls} value={f.area} onChange={(e) => set("area", e.target.value)}>
              {DIRECTORY_AREAS.map((a) => <option key={a.key} value={a.key}>{a.label}</option>)}
            </select>
          </Field>
          <Field label="Type">
            <input list="kd-subtypes" className={selectCls} value={f.subtype} onChange={(e) => set("subtype", e.target.value)} placeholder="Pick or type" />
            <datalist id="kd-subtypes">{area?.subtypes.map((s) => <option key={s} value={s} />)}</datalist>
          </Field>
          <Field label="Also show under" hint="Up to 4 other areas." wide>
            <Chips
              options={DIRECTORY_AREAS.filter((a) => a.key !== f.area).map((a) => a.key)}
              labels={Object.fromEntries(DIRECTORY_AREAS.map((a) => [a.key, a.label]))}
              value={f.areas}
              onChange={(v) => set("areas", v.slice(0, 4))}
            />
          </Field>
        </Section>

        <Section title="Organiser and links">
          <Field label="Organiser"><Input value={f.organiserName} onChange={(e) => set("organiserName", e.target.value)} /></Field>
          <Field label="Organiser website"><Input value={f.organiserUrl} onChange={(e) => set("organiserUrl", e.target.value)} placeholder="https://" /></Field>
          <Field label="Official link (where people apply)" wide><Input value={f.officialUrl} onChange={(e) => set("officialUrl", e.target.value)} placeholder="https://" /></Field>
          <Field label="Found via (optional)" hint="Where you first saw it, if not the organiser."><Input value={f.sourceUrl} onChange={(e) => set("sourceUrl", e.target.value)} placeholder="https://" /></Field>
          <Field label="ROR ID (optional)" hint="From ror.org, e.g. 01an7q238."><Input value={f.organiserRorId} onChange={(e) => set("organiserRorId", e.target.value)} /></Field>
        </Section>

        <Section title="Who can apply">
          <Field label="Countries" hint="Two-letter codes, comma-separated (PH, KE, BR), or WORLDWIDE." wide>
            <Input value={f.eligibleCountries} onChange={(e) => set("eligibleCountries", e.target.value)} placeholder="WORLDWIDE" />
          </Field>
          <Field label="Levels" wide><Chips options={LEVELS} labels={LEVEL_LABEL} value={f.levels} onChange={(v) => set("levels", v)} /></Field>
          <Field label="Eligibility in plain words" wide><Textarea rows={2} value={f.eligibilityNote} onChange={(e) => set("eligibilityNote", e.target.value)} placeholder="e.g. Citizens of eligible countries with a bachelor's degree and two years' work experience." /></Field>
          <Field label="Subjects" hint="Comma-separated keywords."><Input value={f.fields} onChange={(e) => set("fields", e.target.value)} /></Field>
          <Field label="Languages" hint="Two-letter codes, e.g. en, fr."><Input value={f.languages} onChange={(e) => set("languages", e.target.value)} /></Field>
        </Section>

        <Section title="Dates">
          <Field label="Organiser's time zone" hint="e.g. Europe/London, Asia/Manila. Dates below are in this zone." wide>
            <Input list="kd-zones" value={f.timezone} onChange={(e) => set("timezone", e.target.value)} placeholder="UTC" />
            <datalist id="kd-zones">{["UTC", "Europe/London", "Europe/Brussels", "America/New_York", "America/Los_Angeles", "Asia/Manila", "Asia/Tokyo", "Asia/Kolkata", "Africa/Nairobi", "Australia/Sydney"].map((z) => <option key={z} value={z} />)}</datalist>
          </Field>
          <Field label="Opens"><Input type="date" value={f.opensAt} onChange={(e) => set("opensAt", e.target.value)} /></Field>
          <Field label="Deadline" hint="Counted to the end of this day.">
            <Input type="date" value={f.closesAt} disabled={f.rolling} onChange={(e) => set("closesAt", e.target.value)} />
          </Field>
          <div className="flex items-center gap-2 sm:col-span-2">
            <Switch id="kd-rolling" checked={f.rolling} onCheckedChange={(v) => set("rolling", v)} />
            <Label htmlFor="kd-rolling" className="text-sm">Rolling: no fixed deadline</Label>
          </div>
          <Field label="Event starts"><Input type="datetime-local" value={f.startsAt} onChange={(e) => set("startsAt", e.target.value)} /></Field>
          <Field label="Event ends"><Input type="datetime-local" value={f.endsAt} onChange={(e) => set("endsAt", e.target.value)} /></Field>
          <Field label="Location" wide><Input value={f.location} onChange={(e) => set("location", e.target.value)} placeholder="City, country, or Online" /></Field>
        </Section>

        <Section title="Funding, format and fees">
          <Field label="Funding">
            <select className={selectCls} value={f.funding} onChange={(e) => set("funding", e.target.value)}>
              {FUNDING.map((x) => <option key={x} value={x}>{FUNDING_LABEL[x]}</option>)}
            </select>
          </Field>
          <Field label="Selection">
            <select className={selectCls} value={f.selection} onChange={(e) => set("selection", e.target.value)}>
              {SELECTION.map((x) => <option key={x} value={x}>{SELECTION_LABEL[x]}</option>)}
            </select>
          </Field>
          <Field label="Format">
            <select className={selectCls} value={f.format} onChange={(e) => set("format", e.target.value)}>
              {FORMAT.map((x) => <option key={x} value={x}>{FORMAT_LABEL[x]}</option>)}
            </select>
          </Field>
          <Field label="Participation fee">
            <select className={selectCls} value={f.hasFee} onChange={(e) => set("hasFee", e.target.value as Form["hasFee"])}>
              <option value="">Not checked yet</option>
              <option value="no">No fee</option>
              <option value="yes">Yes, there is a fee</option>
            </select>
          </Field>
          {f.hasFee === "yes" && <Field label="What is the fee?" wide><Input value={f.feeNote} onChange={(e) => set("feeNote", e.target.value)} placeholder="e.g. USD 50 application fee" /></Field>}
          <Field label="What it covers" wide><Chips options={COVERAGE} labels={COVERAGE_LABEL} value={f.coverage} onChange={(v) => set("coverage", v)} /></Field>
          <Field label="Amount, in the organiser's words" wide><Input value={f.fundingNote} onChange={(e) => set("fundingNote", e.target.value)} placeholder="e.g. Monthly stipend of EUR 1,300 plus travel" /></Field>
        </Section>

        <Section title="How to apply">
          <Field label="Steps" wide><Textarea rows={3} value={f.howToApply} onChange={(e) => set("howToApply", e.target.value)} placeholder="e.g. Apply online on the official site. You need two references and a study plan." /></Field>
        </Section>

        <Section title="Your check">
          <Field label="Evidence link" hint="The organiser's page you checked the facts against. Needed for “Officially verified”." wide>
            <Input value={f.evidenceUrl} onChange={(e) => set("evidenceUrl", e.target.value)} placeholder="https://" />
          </Field>
          <Field label="Note for other checkers (not public)" wide><Textarea rows={2} value={f.checkNote} onChange={(e) => set("checkNote", e.target.value)} /></Field>
        </Section>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-4 lg:self-start">
        <div className="rounded-xl border border-border/70 bg-gradient-to-b from-[var(--royal-50)] to-transparent p-4">
          <div className="flex items-baseline justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Checklist</p>
            <p className="font-display text-2xl tabular-nums">{pct}%</p>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Listing completeness">
            <div className="h-full rounded-full bg-gradient-to-r from-[oklch(0.50_0.18_296)] to-[var(--gold-400)] transition-all" style={{ width: `${pct}%` }} />
          </div>
          <ul className="mt-3 space-y-1.5 text-xs">
            {["Official link", "Organiser", "Who can apply (countries)", "Eligibility requirements", "Closing date, rolling deadline or event date", "Funding amount or coverage", "How to apply", "Participation fee (yes or no)"].map((item) => {
              const missing = check.missing.includes(item);
              return (
                <li key={item} className="flex items-start gap-1.5">
                  {missing ? <Circle className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden /> : <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-emerald-600" aria-hidden />}
                  <span className={missing ? "text-muted-foreground" : ""}>{item}</span>
                </li>
              );
            })}
            <li className="flex items-start gap-1.5">
              {f.evidenceUrl ? <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-emerald-600" aria-hidden /> : <Circle className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden />}
              <span className={f.evidenceUrl ? "" : "text-muted-foreground"}>Evidence link (for verified)</span>
            </li>
          </ul>
        </div>

        <div className="space-y-2 rounded-xl border border-border/70 p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Go live as</p>
          <Button className="w-full justify-start" disabled={!!busy || isNew || check.verify.length > 0} onClick={() => run("verify")} title={check.verify.join("\n")}>
            {busy === "verify" ? <Loader2 className="size-4 animate-spin" /> : <BadgeCheck className="size-4" />} Officially verified
          </Button>
          {check.verify.length > 0 && !isNew && <p className="text-[11px] leading-snug text-muted-foreground">Complete the checklist and add the evidence link to unlock.</p>}
          <Button variant="outline" className="w-full justify-start" disabled={!!busy || isNew} onClick={() => run("publish", { verification: "SOURCE_LISTED" })}>
            <Globe2 className="size-4" /> Source-listed
          </Button>
          <Button variant="outline" className="w-full justify-start" disabled={!!busy || isNew} onClick={() => run("publish", { verification: "COMMUNITY" })}>
            <MessageSquarePlus className="size-4" /> Community-submitted
          </Button>
          {isNew && <p className="text-[11px] text-muted-foreground">Save the draft first, then choose how it goes live.</p>}
          <div className="pt-2">
            <Button variant="secondary" className="w-full" disabled={!!busy} onClick={() => run("save")}>
              {busy === "save" ? <Loader2 className="size-4 animate-spin" /> : null} {isNew ? "Save draft" : "Save changes"}
            </Button>
          </div>
        </div>

        {!isNew && (
          <div className="space-y-2 rounded-xl border border-border/70 p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Other actions</p>
            <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (needed to suspend or reject)" />
            <div className="grid grid-cols-2 gap-2">
              <Button size="sm" variant="outline" disabled={!!busy || !reason} onClick={() => run("suspend")}><PauseCircle className="size-3.5" /> Suspend</Button>
              <Button size="sm" variant="outline" disabled={!!busy || !reason} onClick={() => run("reject")}><XCircle className="size-3.5" /> Reject</Button>
              {live ? (
                <Button size="sm" variant="outline" disabled={!!busy} onClick={() => run("draft")}>Unpublish</Button>
              ) : (
                <Button size="sm" variant="outline" disabled={!!busy || item.publishState === "DRAFT"} onClick={() => run("draft")}>Back to draft</Button>
              )}
              <Button size="sm" variant="outline" disabled={!!busy} onClick={() => run("archive")}><Archive className="size-3.5" /> Archive</Button>
            </div>
            {!["PUBLISHED", "SUSPENDED"].includes(item.publishState) && (
              <Button size="sm" variant="ghost" className="w-full text-rose-600 hover:text-rose-700" disabled={!!busy} onClick={remove}><Trash2 className="size-3.5" /> Delete</Button>
            )}
            {item.publishState !== "DRAFT" && (
              <a href={`/directory/${item.slug}`} target="_blank" rel="noopener" className="flex items-center gap-1 pt-1 text-xs text-primary hover:underline">
                View public page <ExternalLink className="size-3" />
              </a>
            )}
          </div>
        )}
        <div className="space-y-1 text-[11px] text-muted-foreground">
          <p>Every action is recorded in the audit log.</p>
          {!isNew && item.submitterEmail && <p>Suggested by {item.submitterEmail} (never shown publicly).</p>}
        </div>
      </aside>
    </div>
  );
}

export function KnowledgeDirectoryTab() {
  const [queue, setQueue] = useState<string>("review");
  const [q, setQ] = useState("");
  const [data, setData] = useState<DeskData | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<AdminOpportunity | "new" | null>(null);
  const [loadingStarters, setLoadingStarters] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await apiFetch<DeskData>(`/api/admin/knowledge-directory?queue=${queue}&q=${encodeURIComponent(q)}`));
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [queue, q]);

  useEffect(() => {
    const t = setTimeout(load, q ? 250 : 0);
    return () => clearTimeout(t);
  }, [load, q]);

  async function loadStarters() {
    setLoadingStarters(true);
    try {
      const r = await apiFetch<{ added: number }>("/api/admin/knowledge-directory/starters", { method: "POST" });
      toast.success(`${r.added} starter drafts added to "To review"`);
      setQueue("review");
      load();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setLoadingStarters(false);
    }
  }

  const counts = data?.counts ?? {};

  return (
    <div className="space-y-6" data-testid="knowledge-directory-tab">
      <div className="relative overflow-hidden rounded-2xl border border-[var(--royal-300)]/25 bg-gradient-to-br from-[oklch(0.30_0.13_293)] via-[oklch(0.36_0.16_294)] to-[oklch(0.24_0.10_292)] p-6 text-white shadow-lg">
        <div aria-hidden className="pointer-events-none absolute -right-16 -top-20 size-64 rounded-full bg-[var(--gold-400)]/20 blur-3xl" />
        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-[var(--gold-300)]"><Compass className="size-4" /> Knowledge Directory</p>
            <h2 className="mt-1 font-display text-2xl sm:text-3xl">Review desk</h2>
            <p className="mt-1 max-w-xl text-sm text-white/75">Check each listing against the organiser's own page, then choose how it goes live. Nothing is published without a person.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {(data?.startersAvailable ?? 0) > 0 && (
              <Button variant="secondary" onClick={loadStarters} disabled={loadingStarters}>
                {loadingStarters ? <Loader2 className="size-4 animate-spin" /> : <MessageSquarePlus className="size-4" />} Load {data?.startersAvailable} starter drafts
              </Button>
            )}
            <Button onClick={() => setEditing("new")} className="bg-[var(--gold-400)] text-[oklch(0.24_0.10_292)] hover:bg-[var(--gold-300)]"><Plus className="size-4" /> New listing</Button>
            <Button asChild variant="ghost" className="text-white hover:bg-white/10 hover:text-white">
              <a href="/directory" target="_blank" rel="noopener"><ExternalLink className="size-4" /> Public page</a>
            </Button>
          </div>
        </div>
        <dl className="relative mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ["To review", counts.review ?? 0],
            ["Suggestions", counts.submissions ?? 0],
            ["Live", counts.published ?? 0],
            ["Re-check due", counts.recheck ?? 0],
          ].map(([k, v]) => (
            <div key={k} className="rounded-xl bg-white/10 px-3 py-2 backdrop-blur">
              <dt className="text-[11px] uppercase tracking-wider text-white/60">{k}</dt>
              <dd className="font-display text-2xl tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Queues">
          {QUEUES.map((x) => (
            <button
              key={x.key}
              role="tab"
              aria-selected={queue === x.key}
              onClick={() => setQueue(x.key)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                queue === x.key ? "border-primary bg-primary text-primary-foreground shadow-sm" : "border-border bg-background hover:border-primary/40"
              }`}
            >
              {x.label}
              <span className={`rounded-full px-1.5 text-[10px] tabular-nums ${queue === x.key ? "bg-white/20" : "bg-muted"}`}>{counts[x.key] ?? 0}</span>
            </button>
          ))}
        </div>
        <div className="relative ml-auto w-full sm:w-64">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" aria-hidden />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search title or organiser" className="pl-8" aria-label="Search listings" />
        </div>
        <Button variant="ghost" size="icon" onClick={load} aria-label="Refresh"><RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} /></Button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-border/70 bg-card">
        {loading && !data ? (
          <div className="flex items-center justify-center gap-2 p-10 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Loading…</div>
        ) : !data?.items.length ? (
          <div className="p-10 text-center">
            <Compass className="mx-auto size-8 text-[var(--royal-400)]" aria-hidden />
            <p className="mt-2 font-medium">Nothing in this queue</p>
            <p className="text-sm text-muted-foreground">
              {queue === "review" && (data?.startersAvailable ?? 0) > 0 ? "Load the starter drafts or add a new listing to begin." : "Choose another queue or add a new listing."}
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-border/70">
            {data.items.map((o) => {
              const a = areaByKey(o.area);
              return (
                <li key={o.id}>
                  <button type="button" onClick={() => setEditing(o)} className="group flex w-full flex-col gap-2 px-4 py-3 text-left transition hover:bg-[var(--royal-50)]/60 sm:flex-row sm:items-center sm:gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate font-medium group-hover:text-primary">{o.title}</span>
                        <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${STATE_STYLE[o.publishState]}`}>{STATE_LABEL[o.publishState]}</span>
                        <VerificationPill v={o.verification} />
                        {o.needsRecheck && <Badge variant="outline" className="gap-1 border-amber-500/50 text-amber-700 dark:text-amber-300"><AlertTriangle className="size-3" /> Re-check</Badge>}
                        {o.checkNote?.startsWith("Possible duplicate") && <Badge variant="outline" className="border-rose-500/50 text-rose-700 dark:text-rose-300">Possible duplicate</Badge>}
                      </div>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {o.organiserName} · {a?.label ?? o.area}
                        {o.closesAt ? ` · Deadline ${new Date(o.closesAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric", timeZone: o.timezone ?? "UTC" })}` : o.rolling ? " · Rolling" : ""}
                        {o.publishState === "PUBLISHED" ? ` · ${STATUS_LABEL[o.status]}` : ""}
                      </p>
                    </div>
                    <div className="flex w-full items-center gap-2 sm:w-40">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                        <div className="h-full rounded-full bg-gradient-to-r from-[oklch(0.50_0.18_296)] to-[var(--gold-400)]" style={{ width: `${o.completeness}%` }} />
                      </div>
                      <span className="w-9 text-right text-xs tabular-nums text-muted-foreground">{o.completeness}%</span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <Sheet open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-5xl">
          <SheetHeader>
            <SheetTitle className="font-display text-xl">{editing === "new" ? "New listing" : editing?.title}</SheetTitle>
            <SheetDescription>
              {editing === "new" ? "Saved as a draft. Nothing goes live until you choose how." : <>Last updated {editing ? new Date(editing.updatedAt).toLocaleString() : ""}</>}
            </SheetDescription>
          </SheetHeader>
          <div className="px-4 pb-8">
            {editing && <Editor key={editing === "new" ? "new" : editing.id} item={editing} onClose={() => setEditing(null)} onSaved={load} />}
          </div>
        </SheetContent>
      </Sheet>

      <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><Send className="size-3.5" /> Public suggestions arrive under “Suggestions” as Community-submitted drafts.</p>
    </div>
  );
}
