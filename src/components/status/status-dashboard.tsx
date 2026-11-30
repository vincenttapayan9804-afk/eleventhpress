"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Activity, CircleAlert, CircleCheck, CircleDashed, CircleX, Clock, Gauge, ShieldCheck } from "lucide-react";
import type { ComponentState, ComponentStatus } from "@/lib/system-status";
import type { HistorySummary } from "@/lib/status-history";
import { LatencyChart, UptimeChart } from "./status-charts";
import { AMBER, GREEN, NO_DATA, RED, fmtDay, uptimeColor } from "./status-colors";

export interface StatusSnapshot {
  overall: ComponentState;
  checkedAt: string;
  components: ComponentStatus[];
}

const STYLE: Record<ComponentState, { label: string; cls: string; Icon: typeof CircleCheck }> = {
  operational: { label: "Operational", cls: "text-emerald-600 dark:text-emerald-400", Icon: CircleCheck },
  limited: { label: "Limited", cls: "text-amber-600 dark:text-amber-400", Icon: CircleDashed },
  degraded: { label: "Degraded", cls: "text-amber-600 dark:text-amber-400", Icon: CircleAlert },
  down: { label: "Outage", cls: "text-rose-600 dark:text-rose-400", Icon: CircleX },
};

const HEADLINE: Record<ComponentState, string> = {
  operational: "All systems operational",
  limited: "All systems operational",
  degraded: "Some systems are slow",
  down: "We're having a problem",
};

const POLL_MS = 30_000;
const LIVE_POINTS = 40;

function Kpi({ icon: Icon, label, value, note }: { icon: typeof Gauge; label: string; value: string; note: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <Icon className="h-3.5 w-3.5" aria-hidden />
        {label}
      </p>
      <p className="mt-1 font-display text-2xl font-semibold tabular-nums">{value}</p>
      <p className="mt-0.5 text-[11px] text-muted-foreground">{note}</p>
    </div>
  );
}

/** Live response-time line from this visit's own checks (kept in the browser only). */
function LiveLine({ points }: { points: { at: number; ms: number }[] }) {
  if (points.length < 2) return <p className="text-xs text-muted-foreground">Collecting live readings: one every 30 seconds while this page is open.</p>;
  const max = Math.max(50, ...points.map((p) => p.ms));
  const w = 300;
  const h = 56;
  const xy = points.map((p, i) => [(i / (LIVE_POINTS - 1)) * w, h - 4 - (p.ms / max) * (h - 10)] as const);
  const line = xy.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const last = points[points.length - 1];
  return (
    <div>
      <svg viewBox={`0 0 ${w} ${h}`} className="h-14 w-full" role="img" aria-label={`Live database response time, latest ${last.ms} milliseconds`}>
        <defs>
          <linearGradient id="live-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="currentColor" stopOpacity="0.25" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={`${line} L${xy[xy.length - 1][0]},${h} L0,${h} Z`} fill="url(#live-fill)" className="text-primary" />
        <path d={line} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" className="text-primary" />
        <circle cx={xy[xy.length - 1][0]} cy={xy[xy.length - 1][1]} r="3.5" className="fill-primary" />
      </svg>
      <p className="mt-1 text-[11px] text-muted-foreground">
        Latest {last.ms} ms · {points.length} live reading{points.length === 1 ? "" : "s"} this visit
      </p>
    </div>
  );
}

export function StatusDashboard({ initial, history, admin, lastDailyRun }: { initial: StatusSnapshot; history: HistorySummary; admin: boolean; lastDailyRun: string | null }) {
  const reduce = useReducedMotion();
  const [s, setS] = useState(initial);
  const [live, setLive] = useState<{ at: number; ms: number }[]>(() => {
    const ms = initial.components.find((c) => c.key === "database")?.ms;
    return ms == null ? [] : [{ at: Date.parse(initial.checkedAt), ms }];
  });
  const [updating, setUpdating] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    const tick = async () => {
      if (document.visibilityState !== "visible") return;
      setUpdating(true);
      try {
        const r = await fetch("/api/health", { cache: "no-store" });
        const next = (await r.json()) as StatusSnapshot;
        if (!next?.components) return;
        setS(next);
        const ms = next.components.find((c) => c.key === "database")?.ms;
        if (ms != null) setLive((p) => [...p, { at: Date.parse(next.checkedAt), ms }].slice(-LIVE_POINTS));
      } catch {
        // Keep the last reading; the page says when it was taken.
      } finally {
        setUpdating(false);
      }
    };
    timer.current = setInterval(tick, POLL_MS);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, []);

  const rowByKey = new Map(history.rows.map((r) => [r.key, r]));
  const banner =
    s.overall === "down"
      ? "border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200"
      : s.overall === "degraded"
        ? "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200"
        : "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200";
  const db = s.components.find((c) => c.key === "database");
  const fade = (i: number) =>
    reduce ? {} : { initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.45, delay: 0.05 * i, ease: [0.22, 1, 0.36, 1] as const } };
  const since = history.firstCheck ? fmtDay(history.firstCheck.slice(0, 10)) : null;

  return (
    <>
      <motion.div {...fade(0)} className={`mt-6 flex items-center gap-3 rounded-xl border px-5 py-4 font-medium ${banner}`} role="status" aria-live="polite">
        <span className="relative flex h-3 w-3 shrink-0" aria-hidden>
          {!reduce && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-current opacity-40" />}
          <span className="relative inline-flex h-3 w-3 rounded-full bg-current" />
        </span>
        <span className="flex-1">{HEADLINE[s.overall]}</span>
        <span className="text-xs font-normal opacity-80">{updating ? "Checking…" : "Live · rechecks every 30 s"}</span>
      </motion.div>

      <motion.div {...fade(1)} className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi icon={ShieldCheck} label="Uptime, 30 days" value={history.overallUptime == null ? "—" : `${history.overallUptime}%`} note={history.totalChecks ? `From ${history.totalChecks.toLocaleString("en-GB")} recorded checks` : "No checks recorded yet"} />
        <Kpi icon={Gauge} label="Database response" value={db?.ms != null ? `${db.ms} ms` : "—"} note="Measured just now" />
        <Kpi icon={Activity} label="Parts monitored" value={String(s.components.length)} note={`${s.components.filter((c) => c.state === "operational").length} fully operational`} />
        {admin ? (
          <Kpi icon={Clock} label="Daily maintenance" value={lastDailyRun ? fmtDay(lastDailyRun.slice(0, 10)) : "—"} note={lastDailyRun ? "Last finished run (UTC)" : "No run recorded yet"} />
        ) : (
          <Kpi icon={Clock} label="History kept" value={`${history.days.length} days`} note={history.firstCheck ? `Since ${fmtDay(history.firstCheck.slice(0, 10))}` : "Starts with the first check"} />
        )}
      </motion.div>

      <motion.section {...fade(2)} className="mt-6 overflow-hidden rounded-2xl border border-border bg-card" aria-labelledby="uptime-h">
        <div className="flex flex-wrap items-end justify-between gap-2 px-5 pt-5">
          <div>
            <h2 id="uptime-h" className="font-display text-lg font-semibold">Uptime, last 30 days</h2>
            <p className="text-xs text-muted-foreground">Each bar is one day for one part of the platform. Taller means more of that day's checks found it working. Drag to turn it; hover or tap a bar for the numbers.</p>
          </div>
          <Legend />
        </div>
        <UptimeChart history={history} />
      </motion.section>

      <motion.section {...fade(3)} className="mt-6 grid gap-4 lg:grid-cols-3">
        <div className="overflow-hidden rounded-2xl border border-border bg-card lg:col-span-2">
          <div className="px-5 pt-5">
            <h2 className="font-display text-lg font-semibold">Database response, last 24 hours</h2>
            <p className="text-xs text-muted-foreground">Average response time each hour (UTC). Lower is better.</p>
          </div>
          <LatencyChart history={history} />
        </div>
        <div className="rounded-2xl border border-border bg-card p-5">
          <h2 className="font-display text-lg font-semibold">Live readings</h2>
          <p className="mb-3 text-xs text-muted-foreground">Taken by your browser while this page stays open.</p>
          <LiveLine points={live} />
        </div>
      </motion.section>

      <motion.ul {...fade(4)} className="mt-6 divide-y divide-border rounded-xl border border-border bg-card">
        {s.components.map((c) => {
          const st = STYLE[c.state];
          const row = rowByKey.get(c.key);
          return (
            <li key={c.key} className="px-5 py-4" data-testid="status-row">
              <div className="flex items-center gap-4">
                <st.Icon className={`h-5 w-5 flex-shrink-0 ${st.cls}`} aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{c.name}</p>
                  <p className="text-sm text-muted-foreground">{c.detail}</p>
                </div>
                <div className="text-right">
                  <span className={`text-sm font-medium ${st.cls}`}>{st.label}</span>
                  {row?.uptime != null && <p className="text-[11px] tabular-nums text-muted-foreground">{row.uptime}% · 30 days</p>}
                </div>
              </div>
              {row && (
                <div className="mt-2.5 flex gap-[2px] pl-9" aria-hidden>
                  {row.cells.map((cell) => (
                    <span
                      key={cell.date}
                      title={`${fmtDay(cell.date)}: ${cell.uptime == null ? "no check recorded" : `${cell.uptime}% up`}`}
                      className="h-5 min-w-0 flex-1 rounded-[2px] transition-transform hover:scale-y-125"
                      style={{ background: cell.uptime == null ? NO_DATA : uptimeColor(cell.uptime, cell.worst), opacity: cell.uptime == null ? 0.3 : 1 }}
                    />
                  ))}
                </div>
              )}
            </li>
          );
        })}
      </motion.ul>

      {admin && (
        <p className="mt-4 rounded-lg border border-border bg-muted/40 px-4 py-3 text-xs text-muted-foreground">
          You&apos;re signed in as a platform administrator, so internal rows (payments, sign-in protection, malware scanning, similarity checks, scheduled jobs) and per-feature timings and setup notes are shown. Visitors see a shorter list without them, and the charts show public parts only.
        </p>
      )}
      <p className="mt-4 text-xs text-muted-foreground">
        Checked {new Date(s.checkedAt).toUTCString()}. History is recorded when this page or <code className="font-mono">/api/health</code> is checked, at most once every 5 minutes
        {since ? `, starting ${since}` : ""}. Grey means no check was recorded, not an outage. Uptime monitors can poll <code className="font-mono">/api/health</code>.
      </p>
    </>
  );
}

function Legend() {
  const items: [string, string][] = [
    [GREEN, "99.5% or more"],
    [AMBER, "Slow or below 99.5%"],
    [RED, "Below 95%"],
    [NO_DATA, "No check"],
  ];
  return (
    <ul className="flex flex-wrap gap-3 text-[11px] text-muted-foreground">
      {items.map(([c, l]) => (
        <li key={l} className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: c, opacity: c === NO_DATA ? 0.5 : 1 }} aria-hidden />
          {l}
        </li>
      ))}
    </ul>
  );
}
