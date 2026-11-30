"use client";

import dynamic from "next/dynamic";
import { DataSceneGuard } from "@/components/three-d/lazy";
import type { HistorySummary } from "@/lib/status-history";
import { NO_DATA, fmtDay, latencyColor, uptimeColor } from "./status-colors";

const Landscape = dynamic(() => import("./status-scenes").then((m) => m.UptimeLandscape3D), { ssr: false, loading: () => null });
const Skyline = dynamic(() => import("./status-scenes").then((m) => m.LatencySkyline3D), { ssr: false, loading: () => null });

/** Same numbers as the 3D landscape, as a flat grid: shown before the 3D chunk loads and on devices without WebGL. */
export function UptimeGrid({ history }: { history: HistorySummary }) {
  return (
    <div className="space-y-1.5" role="table" aria-label="Uptime by day for each part of the platform">
      {history.rows.map((r) => (
        <div key={r.key} role="row" className="flex items-center gap-2">
          <span role="rowheader" className="w-28 shrink-0 truncate text-[11px] text-muted-foreground sm:w-40">{r.name}</span>
          <div className="flex min-w-0 flex-1 gap-[2px]">
            {r.cells.map((c) => (
              <span
                key={c.date}
                role="cell"
                title={`${fmtDay(c.date)}: ${c.uptime == null ? "no check recorded" : `${c.uptime}% up`}`}
                className="h-4 min-w-0 flex-1 rounded-[2px]"
                style={{ background: c.uptime == null ? NO_DATA : uptimeColor(c.uptime, c.worst), opacity: c.uptime == null ? 0.35 : 1 }}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function LatencyBars({ history }: { history: HistorySummary }) {
  const max = Math.max(50, ...history.hours.map((h) => h.maxMs ?? 0));
  return (
    <div className="flex h-40 items-end gap-[3px]" role="img" aria-label="Average database response time for each of the last 24 hours">
      {history.hours.map((h) => (
        <span
          key={h.hour}
          title={`${h.hour} UTC: ${h.avgMs == null ? "no check recorded" : `${h.avgMs} ms average`}`}
          className="min-w-0 flex-1 rounded-t-[3px]"
          style={{ height: `${h.avgMs == null ? 3 : 6 + (h.avgMs / max) * 94}%`, background: h.avgMs == null ? NO_DATA : latencyColor(h.avgMs), opacity: h.avgMs == null ? 0.35 : 1 }}
        />
      ))}
    </div>
  );
}

export function UptimeChart({ history }: { history: HistorySummary }) {
  const flat = <UptimeGrid history={history} />;
  return (
    <div className="relative h-72 sm:h-80">
      <DataSceneGuard fallback={<div className="flex h-full items-center">{flat}</div>}>
        <Landscape history={history} />
      </DataSceneGuard>
    </div>
  );
}

export function LatencyChart({ history }: { history: HistorySummary }) {
  return (
    <div className="relative h-56">
      <DataSceneGuard fallback={<div className="flex h-full items-end"><div className="w-full"><LatencyBars history={history} /></div></div>}>
        <Skyline history={history} />
      </DataSceneGuard>
    </div>
  );
}
