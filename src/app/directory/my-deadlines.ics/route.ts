import { db } from "@/lib/db";
import { icsCalendar, opportunityEvent } from "@/lib/knowledge-directory";
import { readCalendarToken } from "@/lib/directory-saves-server";
import { getCurrentTenant } from "@/lib/tenant";
import { resourceBrandFor } from "@/lib/resources/tenant-brand-server";

export const dynamic = "force-dynamic";

/**
 * GET /directory/my-deadlines.ics?t=<token> — a private calendar
 * subscription holding the deadlines of everything the reader has saved.
 * Calendar apps re-read it a few times a day, so saves show up on their own.
 */
export async function GET(req: Request) {
  const userId = readCalendarToken(new URL(req.url).searchParams.get("t") ?? "");
  if (!userId) return new Response("This calendar link is not valid.", { status: 404 });
  const saves = await db.directorySave.findMany({ where: { userId, kind: "OPP" }, select: { ref: true }, take: 500 });
  const opps = saves.length
    ? await db.opportunity.findMany({ where: { slug: { in: saves.map((s) => s.ref) }, publishState: "PUBLISHED" } })
    : [];
  const brand = await resourceBrandFor(await getCurrentTenant().catch(() => null));
  const now = new Date();
  const events = opps.map((o) => opportunityEvent(o, `${brand.baseUrl}/directory/${o.slug}`, now)).filter((e): e is string[] => e !== null);
  return new Response(icsCalendar(events, "Saved deadlines"), {
    headers: { "Content-Type": "text/calendar; charset=utf-8", "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" },
  });
}
