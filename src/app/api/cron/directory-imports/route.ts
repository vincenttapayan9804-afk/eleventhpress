import { NextRequest, NextResponse } from "next/server";
import { syncFundingImports } from "@/lib/knowledge-directory-imports";
import { runDirectorySync } from "@/lib/directories/importers/sync";
import { db } from "@/lib/db";

/**
 * GET /api/cron/directory-imports
 *
 * The daily import for both directories, on its own schedule so it has the
 * whole time limit: it used to share /api/cron/sweep-all with about twenty
 * other jobs and was cut off when that run hit the limit.
 *  1. Knowledge Directory: open EU and US federal funding calls.
 *  2. Global Directories: open registries (each carries on tomorrow where it stopped).
 * Same fail-closed CRON_SECRET gate as every other cron route.
 */
export const maxDuration = 300;

const IMPORTS_RUN_MARKER = "cron:directory-imports";

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: "CRON_SECRET not configured" }, { status: 403 });
  if (req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Unauthorized" }, { status: 403 });

  const started = Date.now();
  const knowledgeDirectory = await syncFundingImports({ budgetMs: 70_000 }).catch((e) => ({ error: e instanceof Error ? e.message : String(e) }));
  // Whatever is left, keeping a safe margin before the 300-second limit.
  const left = 250_000 - (Date.now() - started);
  const globalDirectories = left > 20_000 ? await runDirectorySync({ budgetMs: left }).catch((e) => ({ error: e instanceof Error ? e.message : String(e) })) : { skipped: "no time left today" };
  // Tell the visit-triggered imports that today's run is done, so they don't repeat it.
  const done = new Date();
  for (const key of ["KD_IMPORT", "AUTO"]) {
    await db.directorySyncState.upsert({ where: { key }, update: { lastRunAt: done, lastOkAt: done }, create: { key, lastRunAt: done, lastOkAt: done } }).catch(() => {});
  }
  await db.maintenanceRun
    .upsert({ where: { name: IMPORTS_RUN_MARKER }, update: { completedAt: new Date() }, create: { name: IMPORTS_RUN_MARKER } })
    .catch((e) => console.error("[directory-imports] could not record the run", e));
  console.log("[directory-imports] done in", Math.round((Date.now() - started) / 1000), "s");
  return NextResponse.json({ ok: true, seconds: Math.round((Date.now() - started) / 1000), knowledgeDirectory, globalDirectories });
}
