"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { Bookmark, BookmarkCheck, CheckCircle2, Check, Copy, Loader2, MapPin, Search, Send, Share2, X } from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { countryName, filterEntries, type DirectoryEntry } from "@/lib/directories/entries";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { SourceListedBadge } from "./directories-ui";

// ── Saved list (kept on this device only; no account needed) ────────────────

export interface SavedEntry { key: string; name: string; href: string; collection: string }
const KEY = "dirs-saved-v1";
const listeners = new Set<() => void>();
let cache: SavedEntry[] | null = null;
const EMPTY: SavedEntry[] = [];

function read(): SavedEntry[] {
  if (cache) return cache;
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "[]");
    cache = Array.isArray(v) ? v.filter((x) => x && typeof x.key === "string" && typeof x.href === "string").slice(0, 300) : [];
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

export function useSavedEntries() {
  const items = useSyncExternalStore(
    (l) => {
      listeners.add(l);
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
    toggle: (item: SavedEntry) => write(items.some((i) => i.key === item.key) ? items.filter((i) => i.key !== item.key) : [item, ...items]),
    remove: (key: string) => write(items.filter((i) => i.key !== key)),
    clear: () => write([]),
  };
}

export const entryKey = (e: Pick<DirectoryEntry, "collection" | "slug">) => `${e.collection}/${e.slug}`;
export const entryHref = (e: Pick<DirectoryEntry, "collection" | "slug">) => `/directories/${e.collection}/${e.slug}`;

export function SaveEntryButton({ e, variant = "icon" }: { e: DirectoryEntry; variant?: "icon" | "full" }) {
  const saved = useSavedEntries();
  const key = entryKey(e);
  const on = saved.has(key);
  const Icon = on ? BookmarkCheck : Bookmark;
  const toggle = () => saved.toggle({ key, name: e.name, href: entryHref(e), collection: e.collection });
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

export function SavedButton() {
  const saved = useSavedEntries();
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" className="gap-2" data-testid="dirs-saved">
          <BookmarkCheck className="size-4" aria-hidden /> Saved <span className="tabular-nums text-muted-foreground">{saved.items.length}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent side="bottom" align="end" avoidCollisions={false} className="w-80">
        <p className="text-sm font-semibold">Saved on this device</p>
        {saved.items.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">Tap the bookmark on any entry to keep it here. Nothing is sent to us.</p>
        ) : (
          <ul className="mt-2 max-h-72 space-y-1 overflow-y-auto">
            {saved.items.map((i) => (
              <li key={i.key} className="flex items-center justify-between gap-2 rounded-md px-2 py-1.5 hover:bg-muted">
                <a href={i.href} className="min-w-0 truncate text-sm hover:underline">{i.name}</a>
                <button type="button" onClick={() => saved.remove(i.key)} aria-label={`Remove ${i.name}`} className="rounded-md p-1 text-muted-foreground hover:text-foreground"><X className="size-3.5" /></button>
              </li>
            ))}
          </ul>
        )}
        {saved.items.length > 0 && <button type="button" onClick={saved.clear} className="mt-2 text-xs text-muted-foreground underline-offset-2 hover:underline">Clear all</button>}
      </PopoverContent>
    </Popover>
  );
}

// ── Entry card and browser ──────────────────────────────────────────────────

export function EntryCard({ e, showDirectory }: { e: DirectoryEntry; showDirectory?: string }) {
  return (
    <article className="group relative flex flex-col rounded-2xl border border-border/70 bg-card p-5 transition hover:-translate-y-0.5 hover:border-[var(--royal-300)]/60 hover:shadow-md motion-reduce:hover:translate-y-0">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[var(--gold-600)] dark:text-[var(--gold-300)]">{showDirectory ? `${showDirectory} · ` : ""}{e.category}</p>
          <h3 className="mt-1 font-display text-lg font-semibold leading-snug">
            <a href={entryHref(e)} className="after:absolute after:inset-0 group-hover:text-primary">{e.name}</a>
          </h3>
        </div>
        <SaveEntryButton e={e} />
      </div>
      <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">{e.summary}</p>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1"><MapPin className="size-3.5" aria-hidden />{e.city ? `${e.city}, ` : ""}{countryName(e.country)}</span>
        <SourceListedBadge />
      </div>
    </article>
  );
}

function Picker({ label, value, onChange, options, placeholder }: { label: string; value: string; onChange: (v: string) => void; options: [string, string][]; placeholder: string }) {
  const [open, setOpen] = useState(false);
  const current = options.find(([v]) => v === value)?.[1];
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" aria-label={label} className="flex h-11 w-full items-center justify-between gap-2 rounded-xl border bg-background px-3 text-left text-sm sm:w-56">
          <span className={`truncate ${current ? "" : "text-muted-foreground"}`}>{current ?? placeholder}</span>
          <span aria-hidden className={`text-muted-foreground transition ${open ? "rotate-180" : ""}`}>▾</span>
        </button>
      </PopoverTrigger>
      <PopoverContent side="bottom" align="start" avoidCollisions={false} className="max-h-[min(320px,var(--radix-popover-content-available-height))] w-[var(--radix-popover-trigger-width)] min-w-56 overflow-y-auto p-1">
        <div role="listbox" aria-label={label}>
          {[["", placeholder] as [string, string], ...options].map(([v, l]) => (
            <button key={v || "all"} type="button" role="option" aria-selected={v === value} onClick={() => { onChange(v); setOpen(false); }} className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted">
              <span>{l}</span>{v === value && <Check className="size-4 text-primary" aria-hidden />}
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

/** Search, category and country filters over one directory, or over all of them. */
export function EntryBrowser({ entries, categories, directoryNames, placeholder, idleLimit }: { entries: DirectoryEntry[]; categories?: readonly string[]; directoryNames?: Record<string, string>; placeholder: string; idleLimit?: number }) {
  const [text, setText] = useState("");
  const [category, setCategory] = useState("");
  const [country, setCountry] = useState("");
  const [directory, setDirectory] = useState("");
  const countries = useMemo(() => [...new Set(entries.map((e) => e.country))].map((c): [string, string] => [c, countryName(c)]).sort((a, b) => a[1].localeCompare(b[1], "en")), [entries]);
  const list = filterEntries(directory ? entries.filter((e) => e.collection === directory) : entries, { text, category, country });
  const active = !!(text || category || country || directory);
  const shown = !active && idleLimit ? list.slice(0, idleLimit) : list;

  return (
    <div>
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        <label className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-xl border bg-background px-3 focus-within:ring-2 focus-within:ring-[var(--gold-300)]">
          <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <span className="sr-only">Search</span>
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} className="h-full w-full min-w-0 bg-transparent text-sm outline-none focus-visible:outline-none!" data-testid="dirs-search" />
        </label>
        {directoryNames && <Picker label="Directory" value={directory} onChange={setDirectory} placeholder="All directories" options={Object.entries(directoryNames)} />}
        <Picker label="Country" value={country} onChange={setCountry} placeholder="All countries" options={countries} />
      </div>
      {categories && (
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Categories">
          {["", ...categories].map((c) => {
            const on = category === c;
            const n = c ? entries.filter((e) => e.category === c).length : entries.length;
            return (
              <button key={c || "all"} type="button" aria-pressed={on} onClick={() => setCategory(c)} className={`rounded-full border px-3.5 py-1.5 text-sm transition ${on ? "border-[var(--royal-500)] bg-[var(--royal-500)] font-medium text-white" : "border-border hover:border-primary/40"}`}>
                {c || "All"} <span className={`tabular-nums ${on ? "text-white/75" : "text-muted-foreground"}`}>{n}</span>
              </button>
            );
          })}
        </div>
      )}
      <div className="mt-4 flex items-center justify-between gap-2 text-sm text-muted-foreground" aria-live="polite">
        <span>{shown.length < list.length ? `Showing ${shown.length} of ${entries.length}. Search or filter to see the rest.` : `Showing ${list.length} of ${entries.length}`}</span>
        {active && <button type="button" onClick={() => { setText(""); setCategory(""); setCountry(""); setDirectory(""); }} className="underline-offset-2 hover:underline">Clear filters</button>}
      </div>
      {list.length === 0 ? (
        <p className="mt-6 rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">Nothing matches yet. Try fewer filters, or suggest an organisation below.</p>
      ) : (
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((e) => <EntryCard key={entryKey(e)} e={e} showDirectory={directoryNames?.[e.collection]} />)}
        </div>
      )}
    </div>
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

