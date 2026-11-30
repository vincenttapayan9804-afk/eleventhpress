import type { Metadata } from "next";
import { headers } from "next/headers";
import { getSessionFromHeaders } from "@/lib/auth";
import { db } from "@/lib/db";
import { DAILY_RUN_MARKER, publicView, systemStatus } from "@/lib/system-status";
import { recordStatusSample, statusHistory } from "@/lib/status-history";
import { StatusDashboard } from "@/components/status/status-dashboard";

export const metadata: Metadata = {
  title: "Platform status",
  description: "Live status, 30-day uptime and response times for the website, accounts, peer review, storage, email, DOI registration, search and AI features.",
};
export const dynamic = "force-dynamic";

/** /status — live platform health (src/lib/system-status.ts) with recorded history (src/lib/status-history.ts); /api/health is the machine-readable version. */
export default async function StatusPage() {
  const admin = getSessionFromHeaders(await headers())?.role === "SUPER_ADMIN";
  const full = await systemStatus();
  await recordStatusSample(full);
  const s = admin ? full : publicView(full);
  // Charts show only the rows this viewer may see.
  const [history, lastRun] = await Promise.all([
    statusHistory(s.components),
    db.maintenanceRun.findUnique({ where: { name: DAILY_RUN_MARKER } }).catch(() => null),
  ]);
  return (
    <main className="min-h-dvh bg-background px-4 py-14">
      <div className="mx-auto max-w-5xl">
        <a href="/" className="text-sm font-medium text-primary hover:underline">← Home</a>
        <h1 className="mt-6 font-display text-4xl font-semibold tracking-tight">Platform status</h1>
        <StatusDashboard initial={s} history={history} admin={admin} lastDailyRun={admin ? (lastRun?.completedAt.toISOString() ?? null) : null} />
      </div>
    </main>
  );
}
