import { NextRequest, NextResponse } from "next/server";
import { getAcademyPolicy } from "@/lib/academy-policies";
import { academyPolicyPdfFileName, buildAcademyPolicyPdf } from "@/lib/academy-policy-pdf";
import { resolveTenantFromHeaders, tenantCacheControl } from "@/lib/tenant";

/**
 * GET /academy/policies/[slug]/pdf — public, no auth. The official, branded
 * PDF edition of an Academy policy, rendered from the same data as
 * /academy/policies/[slug]. `?inline=1` opens it in the browser instead of
 * downloading. Content only changes on deploy, so it is cached at the edge
 * for a day.
 */
export const runtime = "nodejs";

export async function GET(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const policy = getAcademyPolicy(slug);
  if (!policy) return NextResponse.json({ error: "No policy with this name" }, { status: 404 });
  const tenant = await resolveTenantFromHeaders(req.headers).catch(() => null);

  const pdf = await buildAcademyPolicyPdf(policy);
  const inline = req.nextUrl.searchParams.get("inline") === "1";
  return new NextResponse(new Uint8Array(pdf), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${academyPolicyPdfFileName(policy)}"`,
      "Content-Length": String(pdf.length),
      "Cache-Control": tenantCacheControl(req, tenant, "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800"),
    },
  });
}
