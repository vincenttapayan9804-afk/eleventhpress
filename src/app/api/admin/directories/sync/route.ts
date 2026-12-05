import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requirePlatformSuperAdmin } from "@/lib/tenant-auth";
import { runDirectorySync } from "@/lib/directories/importers/sync";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** GET: progress of each registry import. */
export async function GET(req: NextRequest) {
  const auth = await requirePlatformSuperAdmin(req.headers);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const [states, counts] = await Promise.all([
    db.directorySyncState.findMany({ orderBy: { key: "asc" } }),
    db.directoryRecord.groupBy({ by: ["source"], _count: { _all: true } }),
  ]);
  return NextResponse.json({ states, counts: Object.fromEntries(counts.map((c) => [c.source, c._count._all])) });
}

/** POST: run the registry imports now, within a time budget. */
export async function POST(req: NextRequest) {
  const auth = await requirePlatformSuperAdmin(req.headers);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const results = await runDirectorySync({ budgetMs: 240_000 });
  return NextResponse.json({ ok: results.every((r) => !r.error), results });
}
