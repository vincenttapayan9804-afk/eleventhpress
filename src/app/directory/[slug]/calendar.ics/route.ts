import { opportunityIcs } from "@/lib/knowledge-directory";
import { getVisibleBySlug } from "@/lib/knowledge-directory-server";
import { getCurrentTenant } from "@/lib/tenant";
import { resourceBrandFor } from "@/lib/resources/tenant-brand-server";

export const dynamic = "force-dynamic";

/** GET /directory/[slug]/calendar.ics — the deadline (or event) as a calendar file. */
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const o = await getVisibleBySlug(slug);
  if (!o) return new Response("Not found", { status: 404 });
  const brand = await resourceBrandFor(await getCurrentTenant().catch(() => null));
  const ics = opportunityIcs(o, `${brand.baseUrl}/directory/${o.slug}`);
  if (!ics) return new Response("This listing has no date to add to a calendar.", { status: 404 });
  return new Response(ics, {
    headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": `attachment; filename="${o.slug}.ics"` },
  });
}
