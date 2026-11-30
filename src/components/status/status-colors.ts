import type { ComponentState } from "@/lib/system-status";

export const NO_DATA = "#a8a3b5";
export const GREEN = "#10b981";
export const AMBER = "#f59e0b";
export const RED = "#e11d48";

/** Colour of one day's uptime bar. A day with a slow (degraded) check is amber even at 100 %. */
export function uptimeColor(uptime: number, worst: ComponentState | null): string {
  if (uptime < 95) return RED;
  if (uptime < 99.5 || worst === "degraded") return AMBER;
  return GREEN;
}

export function latencyColor(ms: number): string {
  if (ms > 1500) return RED;
  if (ms > 400) return AMBER;
  return GREEN;
}

export function fmtDay(iso: string): string {
  return new Date(iso + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
}
