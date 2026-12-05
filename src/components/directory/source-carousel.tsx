"use client";

import { useMemo, useState } from "react";
import { ArrowRight, Pause, Play } from "lucide-react";
import { SOURCE_REGISTER, type RegisterSource } from "@/lib/directory-source-register";

/** Ivy League universities in the register lead the carousel. */
const IVY = new Set(["harvard", "yale", "princeton", "columbia", "penn"]);

const TABS = [
  { key: "all", label: "All" },
  { key: "universities", label: "Universities" },
  { key: "international", label: "International & UN" },
  { key: "scholarships", label: "Scholarships" },
  { key: "research", label: "Research & events" },
] as const;
type Tab = (typeof TABS)[number]["key"];

function inTab(s: RegisterSource, t: Tab) {
  if (t === "all") return true;
  if (t === "universities") return s.group === "universities" || s.key === "mit-ocw" || s.key === "openlearn";
  if (t === "international") return s.group === "international" || ["un-careers", "unv", "un-events", "unesco-events", "who-events", "wef-events"].includes(s.key);
  if (t === "scholarships") return s.group === "scholarships";
  return s.group === "research" || s.group === "events";
}

/** The sources we list from, sliding across the hero. Names only, never logos: no affiliation is implied. */
export function SourceCarousel() {
  const [tab, setTab] = useState<Tab>("all");
  const [paused, setPaused] = useState(false);

  const sources = useMemo(() => {
    const seen = new Set<string>();
    return SOURCE_REGISTER.filter((s) => s.use === "LISTINGS" && !seen.has(s.name) && seen.add(s.name));
  }, []);
  const list = sources.filter((s) => inTab(s, tab));
  // Universities and international bodies first, so they lead the "All" view.
  const lead = (s: RegisterSource) => (IVY.has(s.key) ? 0 : s.group === "universities" ? 1 : s.group === "international" ? 2 : 3);
  const sorted = [...list].sort((a, b) => lead(a) - lead(b));
  // "All": universities, open learning and scholarships on top; international bodies lead the second row.
  const top = (s: RegisterSource) => ["universities", "open-knowledge", "scholarships"].includes(s.group);
  const half = Math.ceil(sorted.length / 2);
  const rows = tab === "all"
    ? [sorted.filter(top), sorted.filter((s) => !top(s))]
    : sorted.length > 10 ? [sorted.slice(0, half), sorted.slice(half)] : [sorted];

  return (
    <div className="mt-10 border-t border-white/10 pt-6" data-testid="kd-sources-carousel">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/60">Sources we list from</p>
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Source type">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={tab === t.key}
              onClick={() => setTab(t.key)}
              className={`rounded-full px-3 py-1 text-xs transition ${tab === t.key ? "bg-white/90 font-medium text-[oklch(0.24_0.10_292)]" : "text-white/70 ring-1 ring-white/15 hover:bg-white/10 hover:text-white"}`}
            >
              {t.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? "Play the sources carousel" : "Pause the sources carousel"}
            className="ml-1 grid size-7 place-items-center rounded-full text-white/70 ring-1 ring-white/15 hover:bg-white/10 hover:text-white"
          >
            {paused ? <Play className="size-3.5" aria-hidden /> : <Pause className="size-3.5" aria-hidden />}
          </button>
        </div>
      </div>

      <div className="kd-marquee mt-5 space-y-4 [mask-image:linear-gradient(90deg,transparent,black_6%,black_94%,transparent)]" data-paused={paused || undefined}>
        {rows.map((row, i) => (
          <div key={`${tab}-${i}`} className="overflow-hidden">
            <ul className={`kd-marquee-track flex w-max items-center gap-x-12 pr-12 sm:gap-x-16 sm:pr-16 ${i % 2 ? "kd-marquee-reverse" : ""}`} style={{ animationDuration: `${Math.max(28, row.length * 4.5)}s` }}>
              {[...row, ...row].map((s, j) => (
                <li key={`${s.key}-${j}`} aria-hidden={j >= row.length || undefined}>
                  <a
                    href={`/directory/sources#${s.group}`}
                    tabIndex={j >= row.length ? -1 : undefined}
                    title={`${s.name}: ${s.focus}`}
                    className="whitespace-nowrap font-display text-xl font-semibold text-white/60 transition-colors hover:text-[var(--gold-300)] focus-visible:text-[var(--gold-300)] focus-visible:outline-none sm:text-2xl"
                  >
                    {s.name}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[11px] text-white/50">
        <span>Names identify sources only. We are not affiliated with or endorsed by these organisations.</span>
        <a href="/directory/sources" className="inline-flex items-center gap-1 font-medium text-[var(--gold-300)] hover:text-[var(--gold-200)]">
          See all {sources.length} sources <ArrowRight className="size-3.5" aria-hidden />
        </a>
      </div>
    </div>
  );
}
