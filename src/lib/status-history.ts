import { db } from "@/lib/db";
import type { ComponentState, ComponentStatus } from "@/lib/system-status";

/**
 * History behind the charts on /status. Every number here comes from a real,
 * recorded check: one StatusSample is written when /status or /api/health is
 * loaded, at most once every RECORD_EVERY_MS. A day or hour with no sample is
 * shown as "no data", never as up or down.
 */
export const RECORD_EVERY_MS = 5 * 60_000;
export const KEEP_DAYS = 90;
export const HISTORY_DAYS = 30;

export interface Sample {
  checkedAt: Date;
  overall: string;
  dbMs: number | null;
  states: Record<string, string>;
}

export interface DayCell {
  /** YYYY-MM-DD (UTC). */
  date: string;
  /** Share of checks that day in which the component was not down, 0–100; null when there was no check. */
  uptime: number | null;
  checks: number;
  worst: ComponentState | null;
}

export interface HistorySummary {
  days: string[];
  rows: { key: string; name: string; cells: DayCell[]; uptime: number | null }[];
  hours: { hour: string; avgMs: number | null; maxMs: number | null; checks: number }[];
  totalChecks: number;
  firstCheck: string | null;
  overallUptime: number | null;
}

const RANK: Record<string, number> = { operational: 0, limited: 1, degraded: 2, down: 3 };
const isState = (s: string): s is ComponentState => s in RANK;

function dayKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** Round to one decimal, but never show 100 for a day that had an outage. */
export function pct(up: number, total: number): number {
  const v = (up / total) * 100;
  const r = Math.round(v * 10) / 10;
  return up < total && r >= 100 ? 99.9 : r;
}

/** Pure: turn raw samples into the chart data. `components` fixes the row order and names. */
export function summarize(samples: Sample[], components: Pick<ComponentStatus, "key" | "name">[], now: Date): HistorySummary {
  const days: string[] = [];
  for (let i = HISTORY_DAYS - 1; i >= 0; i--) days.push(dayKey(new Date(now.getTime() - i * 86_400_000)));
  const daySet = new Set(days);
  const inRange = samples.filter((s) => daySet.has(dayKey(s.checkedAt))).sort((a, b) => a.checkedAt.getTime() - b.checkedAt.getTime());

  const rows = components.map((c) => {
    let upAll = 0;
    let totalAll = 0;
    const cells: DayCell[] = days.map((date) => {
      const seen = inRange.filter((s) => dayKey(s.checkedAt) === date && isState(s.states[c.key] ?? ""));
      if (!seen.length) return { date, uptime: null, checks: 0, worst: null };
      const up = seen.filter((s) => s.states[c.key] !== "down").length;
      upAll += up;
      totalAll += seen.length;
      const worst = seen.reduce<ComponentState>((w, s) => (RANK[s.states[c.key]] > RANK[w] ? (s.states[c.key] as ComponentState) : w), "operational");
      return { date, uptime: pct(up, seen.length), checks: seen.length, worst };
    });
    return { key: c.key, name: c.name, cells, uptime: totalAll ? pct(upAll, totalAll) : null };
  });

  const hours: HistorySummary["hours"] = [];
  const hourStart = Math.floor(now.getTime() / 3_600_000) * 3_600_000;
  for (let i = 23; i >= 0; i--) {
    const from = hourStart - i * 3_600_000;
    const inHour = samples.filter((s) => s.checkedAt.getTime() >= from && s.checkedAt.getTime() < from + 3_600_000 && s.dbMs != null);
    const ms = inHour.map((s) => s.dbMs as number);
    hours.push({
      hour: new Date(from).toISOString().slice(11, 16),
      avgMs: ms.length ? Math.round(ms.reduce((a, b) => a + b, 0) / ms.length) : null,
      maxMs: ms.length ? Math.max(...ms) : null,
      checks: ms.length,
    });
  }

  const overallUp = inRange.filter((s) => s.overall !== "down").length;
  return {
    days,
    rows,
    hours,
    totalChecks: inRange.length,
    firstCheck: inRange[0]?.checkedAt.toISOString() ?? null,
    overallUptime: inRange.length ? pct(overallUp, inRange.length) : null,
  };
}

/** Record one check, at most once every RECORD_EVERY_MS. Never throws: the status page must load even if this fails. */
export async function recordStatusSample(s: { overall: ComponentState; components: ComponentStatus[] }, now = new Date()): Promise<void> {
  try {
    const last = await db.statusSample.findFirst({ orderBy: { checkedAt: "desc" }, select: { checkedAt: true } });
    if (last && now.getTime() - last.checkedAt.getTime() < RECORD_EVERY_MS) return;
    const states = Object.fromEntries(s.components.map((c) => [c.key, c.state]));
    const dbMs = s.components.find((c) => c.key === "database")?.ms ?? null;
    await db.statusSample.create({ data: { checkedAt: now, overall: s.overall, dbMs, states } });
    await db.statusSample.deleteMany({ where: { checkedAt: { lt: new Date(now.getTime() - KEEP_DAYS * 86_400_000) } } });
  } catch (e) {
    console.error("[status] could not record a status sample", e);
  }
}

/** Summary for the page. Returns an empty summary if the table isn't there yet. */
export async function statusHistory(components: Pick<ComponentStatus, "key" | "name">[], now = new Date()): Promise<HistorySummary> {
  const since = new Date(now.getTime() - HISTORY_DAYS * 86_400_000);
  const rows = await db.statusSample
    .findMany({ where: { checkedAt: { gte: since } }, orderBy: { checkedAt: "asc" }, select: { checkedAt: true, overall: true, dbMs: true, states: true } })
    .catch(() => []);
  const samples: Sample[] = rows.map((r) => ({
    checkedAt: r.checkedAt,
    overall: r.overall,
    dbMs: r.dbMs,
    states: r.states && typeof r.states === "object" && !Array.isArray(r.states) ? (r.states as Record<string, string>) : {},
  }));
  return summarize(samples, components, now);
}
