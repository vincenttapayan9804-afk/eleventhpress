import { NextResponse } from "next/server";
import { getSessionFromHeaders } from "@/lib/auth";
import { publicView, systemStatus } from "@/lib/system-status";
import { recordStatusSample } from "@/lib/status-history";

export const dynamic = "force-dynamic";

/**
 * GET /api/health — machine-readable platform status for uptime monitors
 * (503 when something is down). Configuration-revealing rows are only
 * included for a signed-in platform super admin.
 */
export async function GET(req: Request) {
  const full = await systemStatus();
  await recordStatusSample(full);
  const admin = getSessionFromHeaders(req.headers)?.role === "SUPER_ADMIN";
  const status = admin ? full : publicView(full);
  // The public answer is the same for everyone, so a short shared cache stops repeated calls from reaching the database.
  const cache = admin ? "private, no-store" : "public, max-age=0, s-maxage=15, stale-while-revalidate=15";
  return NextResponse.json(status, { status: status.overall === "down" ? 503 : 200, headers: { "Cache-Control": cache } });
}
