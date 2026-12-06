"use client";

import { useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { Bookmark, BookmarkCheck, CheckCircle2, Check, Copy, Download, Loader2, MapPin, Send, Share2, X } from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { countryName } from "@/lib/directories/country";
import type { PublicRecord } from "@/lib/directories/types";
import { SOURCE_SHORT } from "@/lib/directories/source-labels";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { SourceListedBadge } from "./directories-ui";
import { pushClear, pushMove, pushRemove, pushSave, registerSync, type ServerSave } from "@/components/directory/account-sync";
import { AccountSyncNote, CompareToggle, MoveToList, groupByList, useAccount } from "@/components/directory/phase1-ui";

// ── Saved list: on this device for guests, synced to the account once signed in ──

export interface SavedEntry { key: string; name: string; href: string; collection: string; category?: string; country?: string; url?: string; list?: string }

/** The fields cards and buttons need: a curated or imported entry. */
export type EntryLike = Pick<PublicRecord, "collection" | "slug" | "name" | "category" | "country" | "city" | "summary" | "url" | "source"> & { premium?: Record<string, string> };
const KEY = "dirs-saved-v1";
const listeners = new Set<() => void>();
let cache: SavedEntry[] | null = null;
const EMPTY: SavedEntry[] = [];

function read(): SavedEntry[] {
  if (cache) return cache;
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "[]");
    cache = Array.isArray(v) ? v.filter((x) => x && typeof x.key === "string" && typeof x.href === "string").slice(0, 500) : [];
  } catch {
    cache = [];
  }
  return cache;
}
function write(next: SavedEntry[]) {
  cache = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* private mode: keep for this visit only */
  }
  listeners.forEach((l) => l());
}

const toServer = (i: SavedEntry) => ({ ref: i.key, title: i.name, list: i.list, data: { collection: i.collection, category: i.category ?? null, country: i.country ?? null, url: i.url ?? null } });
function fromServer(s: ServerSave): SavedEntry {
  const d = s.data as { collection?: string; category?: string | null; country?: string | null; url?: string | null };
  const [collection] = s.ref.split("/");
  return { key: s.ref, name: s.title, href: `/directories/${s.ref}`, collection: d.collection ?? collection, category: d.category ?? undefined, country: d.country ?? undefined, url: d.url ?? undefined, list: s.list };
}

export function useSavedEntries() {
  const items = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      registerSync({ kind: "ORG", local: () => read().map(toServer), apply: (rows) => write(rows.map(fromServer)) });
      const onStorage = (e: StorageEvent) => { if (e.key === KEY) { cache = null; l(); } };
      window.addEventListener("storage", onStorage);
      return () => { listeners.delete(l); window.removeEventListener("storage", onStorage); };
    },
    read,
    () => EMPTY,
  );
  return {
    items,
    has: (key: string) => items.some((i) => i.key === key),
    toggle: (item: SavedEntry) => {
      if (items.some((i) => i.key === item.key)) {
        write(items.filter((i) => i.key !== item.key));
        void pushRemove("ORG", item.key);
      } else {
        write([item, ...items]);
        void pushSave("ORG", toServer(item));
      }
    },
    remove: (key: string) => {
      write(items.filter((i) => i.key !== key));
      void pushRemove("ORG", key);
    },
    move: async (key: string, list: string) => {
      const err = await pushMove("ORG", key, list);
      if (!err) write(read().map((i) => (i.key === key ? { ...i, list } : i)));
      return err;
    },
    clear: () => {
      write([]);
      void pushClear("ORG");
    },
  };
}

export const entryKey = (e: Pick<EntryLike, "collection" | "slug">) => `${e.collection}/${e.slug}`;
export const entryHref = (e: Pick<EntryLike, "collection" | "slug">) => `/directories/${e.collection}/${e.slug}`;

export function SaveEntryButton({ e, variant = "icon" }: { e: EntryLike; variant?: "icon" | "full" }) {
  const saved = useSavedEntries();
  const key = entryKey(e);
  const on = saved.has(key);
  const Icon = on ? BookmarkCheck : Bookmark;
  const toggle = () => saved.toggle({ key, name: e.name, href: entryHref(e), collection: e.collection, category: e.category, country: e.country, url: e.url });
  const tone = on ? "border-[var(--gold-400)] bg-[var(--gold-400)]/15 text-[var(--gold-600)] dark:text-[var(--gold-300)]" : "border-border/70 text-muted-foreground hover:border-primary/40 hover:text-primary";
  if (variant === "full") {
    return (
      <button type="button" onClick={toggle} aria-pressed={on} className={`inline-flex h-10 items-center gap-2 rounded-lg border px-4 text-sm font-medium transition ${tone}`}>
        <Icon className="size-4" aria-hidden /> {on ? "Saved" : "Save"}
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={(ev) => { ev.preventDefault(); ev.stopPropagation(); toggle(); }}
      aria-pressed={on}
      aria-label={on ? `Remove ${e.name} from saved` : `Save ${e.name}`}
      className={`relative z-10 inline-flex size-9 shrink-0 items-center justify-center rounded-full border transition ${tone}`}
    >
      <Icon className="size-4" aria-hidden />
    </button>
  );
}

function csvCell(v: string): string {
  const t = /^[=+\-@]/.test(v) ? `'${v}` : v; // never let a spreadsheet run a cell as a formula
  return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
}

/** The saved list as a sheet: open, remove, copy as text or download as CSV. Everything stays on this device. */
export function SavedButton({ directoryNames = {} }: { directoryNames?: Record<string, string> }) {
  const saved = useSavedEntries();
  const acct = useAccount();
  const groups = groupByList(saved.items);
  const lists = groups.map(([l]) => l);
  const [copied, setCopied] = useState(false);
  const abs = (href: string) => (typeof window === "undefined" ? href : new URL(href, window.location.origin).toString());
  const copy = async () => {
    const text = saved.items.map((i) => `${i.name}: ${abs(i.href)}`).join("\n");
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { toast.error("Couldn't copy. Your browser blocked the clipboard."); }
  };
  const download = () => {
    const rows = [["Name", "List", "Directory", "Category", "Country", "Official website", "Directory page"], ...saved.items.map((i) => [i.name, i.list || "Saved", directoryNames[i.collection] ?? i.collection, i.category ?? "", i.country ? countryName(i.country) : "", i.url ?? "", abs(i.href)])];
    const blob = new Blob(["\ufeff" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "saved-directory-entries.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline" className="gap-2" data-testid="dirs-saved">
          <BookmarkCheck className="size-4" aria-hidden /> Saved
          <span className="rounded-full bg-[var(--gold-400)]/20 px-1.5 text-xs tabular-nums text-[var(--gold-600)] dark:text-[var(--gold-300)]">{saved.items.length}</span>
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle className="font-display text-xl">Your saved list</SheetTitle>
          <SheetDescription>{acct.status === "signed-in" ? "Synced to your account, on every device you sign in on." : "Kept on this device. No account needed."}</SheetDescription>
        </SheetHeader>
        <div className="space-y-2 px-4 pb-6">
          <AccountSyncNote kind="ORG" />
          {saved.items.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
              <Bookmark className="mx-auto mb-2 size-6" aria-hidden /> Tap the bookmark on any entry to keep it here.
            </div>
          ) : (
            <>
              <div className="flex flex-wrap gap-2 pb-2">
                <Button size="sm" variant="outline" className="gap-1.5" onClick={copy} data-testid="dirs-saved-copy">{copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />} {copied ? "Copied" : "Copy list"}</Button>
                <Button size="sm" variant="outline" className="gap-1.5" onClick={download} data-testid="dirs-saved-csv"><Download className="size-3.5" /> Download CSV</Button>
              </div>
              {groups.map(([list, rows]) => (
                <div key={list} className="space-y-2 pt-2">
                  {(groups.length > 1 || acct.status === "signed-in") && <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{list} <span className="tabular-nums">({rows.length})</span></h3>}
                  {rows.map((i) => (
                    <div key={i.key} className="flex items-start gap-3 rounded-xl border border-border/70 p-3">
                      <div className="min-w-0 flex-1">
                        <a href={i.href} className="font-medium hover:text-primary">{i.name}</a>
                        <p className="text-xs text-muted-foreground">{[directoryNames[i.collection], i.category, i.country ? countryName(i.country) : ""].filter(Boolean).join(" · ")}</p>
                        {acct.status === "signed-in" && <MoveToList current={i.list || "Saved"} lists={lists} label={i.name} onMove={(l) => saved.move(i.key, l)} />}
                      </div>
                      <button type="button" onClick={() => saved.remove(i.key)} aria-label={`Remove ${i.name}`} className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"><X className="size-4" /></button>
                    </div>
                  ))}
                </div>
              ))}
              <button type="button" onClick={saved.clear} className="pt-2 text-xs text-muted-foreground underline-offset-2 hover:underline">Clear all</button>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

// ── Entry card and browser ──────────────────────────────────────────────────

export function EntryCard({ e, showDirectory }: { e: EntryLike; showDirectory?: string }) {
  const premium = Object.keys(e.premium ?? {}).length;
  return (
    <article className="group relative flex h-full flex-col rounded-2xl border border-border/70 bg-card p-5 shadow-[0_1px_0_oklch(1_0_0/0.6)_inset,0_10px_30px_-18px_oklch(0.38_0.18_295/0.35)] transition duration-300 hover:-translate-y-0.5 hover:border-[var(--royal-300)]/60 hover:shadow-[0_18px_40px_-20px_oklch(0.38_0.18_295/0.45)] motion-reduce:transition-none motion-reduce:hover:translate-y-0">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-xs font-medium text-[var(--gold-600)] dark:text-[var(--gold-300)]">{showDirectory ? `${showDirectory} · ` : ""}{e.category}</p>
          <h3 className="mt-1 font-display text-lg font-semibold leading-snug">
            <a href={entryHref(e)} className="after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none group-hover:text-primary">{e.name}</a>
          </h3>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <CompareToggle kind="ORG" item={{ ref: entryKey(e), title: e.name }} />
          <SaveEntryButton e={e} />
        </div>
      </div>
      <p className="mt-2 line-clamp-3 flex-1 text-sm leading-relaxed text-muted-foreground">{e.summary}</p>
      <div className="mb-3 mt-3 flex flex-wrap gap-1.5">
        {premium > 0 && <span className="rounded-md bg-[var(--gold-400)]/15 px-2 py-0.5 text-[11px] font-medium text-[var(--gold-700)] dark:text-[var(--gold-300)]">{premium} premium {premium === 1 ? "field" : "fields"}</span>}
        {e.source !== "CURATED" && <span className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-foreground/75">From {SOURCE_SHORT[e.source] ?? e.source}</span>}
      </div>
      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3 text-xs text-muted-foreground">
        <span className="inline-flex min-w-0 items-center gap-1"><MapPin className="size-3.5 shrink-0" aria-hidden /><span className="truncate">{e.city ? `${e.city}, ` : ""}{countryName(e.country)}</span></span>
        <SourceListedBadge />
      </div>
    </article>
  );
}

// ── Share ───────────────────────────────────────────────────────────────────

export function ShareButton({ title }: { title: string }) {
  const [copied, setCopied] = useState(false);
  async function share() {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title, url });
      else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      /* cancelled */
    }
  }
  return (
    <Button variant="outline" className="h-10 gap-1.5" onClick={share}>
      {copied ? <Check className="size-4" /> : <Share2 className="size-4" />} {copied ? "Link copied" : "Share"}
    </Button>
  );
}

export function CopyLink({ url }: { url: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button type="button" onClick={() => navigator.clipboard.writeText(url).then(() => { setOk(true); setTimeout(() => setOk(false), 1500); })} className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
      {ok ? <Check className="size-3.5" /> : <Copy className="size-3.5" />} {ok ? "Copied" : "Copy link"}
    </button>
  );
}

// ── Suggest an organisation ─────────────────────────────────────────────────

export function SuggestEntryDialog({ trigger, publisher, directories, defaultDirectory }: { trigger: React.ReactNode; publisher: string; directories: [string, string][]; defaultDirectory?: string }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  async function submit(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const body = Object.fromEntries(new FormData(ev.currentTarget).entries());
    setBusy(true);
    setErrors({});
    try {
      await apiFetch("/api/directories/suggest", { method: "POST", body: JSON.stringify(body) });
      setDone(true);
    } catch (err) {
      const e2 = err as Error & { body?: { issues?: Array<{ path: string[]; message: string }> } };
      const map: Record<string, string> = {};
      for (const i of e2.body?.issues ?? []) map[i.path[0]] = i.message;
      setErrors(map);
      toast.error(e2.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setTimeout(() => setDone(false), 300); }}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        {done ? (
          <div className="py-6 text-center">
            <CheckCircle2 className="mx-auto size-10 text-emerald-600" aria-hidden />
            <DialogTitle className="mt-3 font-display text-xl">Thank you</DialogTitle>
            <DialogDescription className="mt-1">{publisher} will check it against the organisation&apos;s official website before anything is published. Suggestions are never published automatically.</DialogDescription>
            <Button className="mt-5" onClick={() => setOpen(false)}>Done</Button>
          </div>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle className="font-display text-xl">Suggest an organisation or resource</DialogTitle>
              <DialogDescription>It&apos;s free, and {publisher} reviews every suggestion. Listings are never paid for.</DialogDescription>
            </DialogHeader>
            <form onSubmit={submit} className="grid gap-3" noValidate>
              {([["name", "Name", "text"], ["officialUrl", "Official website", "url"]] as const).map(([name, label, type]) => (
                <div key={name} className="space-y-1.5">
                  <Label htmlFor={`ds-${name}`}>{label}</Label>
                  <Input id={`ds-${name}`} name={name} type={type} required placeholder={type === "url" ? "https://" : undefined} aria-invalid={!!errors[name]} />
                  {errors[name] && <p className="text-xs text-rose-600">{errors[name]}</p>}
                </div>
              ))}
              <div className="space-y-1.5">
                <Label htmlFor="ds-directory">Directory</Label>
                <select id="ds-directory" name="directory" defaultValue={defaultDirectory ?? directories[0]?.[0]} className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:bg-input/30">
                  {directories.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ds-summary">What does it do, and who is it for?</Label>
                <Textarea id="ds-summary" name="summary" rows={3} required aria-invalid={!!errors.summary} />
                {errors.summary && <p className="text-xs text-rose-600">{errors.summary}</p>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ds-email">Your email (optional)</Label>
                <Input id="ds-email" name="submitterEmail" type="email" aria-describedby="ds-email-help" />
                <p id="ds-email-help" className="text-xs text-muted-foreground">Only used if we have a question. Never shown publicly.</p>
              </div>
              <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
                <label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
              </div>
              <Button type="submit" disabled={busy} className="mt-1">{busy ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />} Send suggestion</Button>
            </form>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

