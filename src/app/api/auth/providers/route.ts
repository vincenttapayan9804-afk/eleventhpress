import { NextRequest, NextResponse } from "next/server";
import { googleConfigured } from "@/lib/google-oauth";
import { db } from "@/lib/db";
import { resolveTenantFromHeaders } from "@/lib/tenant";

export const dynamic = "force-dynamic";

/** GET — which optional sign-in methods this site offers. */
export async function GET(req: NextRequest) {
  const orcid = !!(process.env.ORCID_CLIENT_ID && process.env.ORCID_CLIENT_SECRET);
  let institutions = 0;
  try {
    const t = await resolveTenantFromHeaders(req.headers);
    const tenantId = t?.id ?? (await db.tenant.findFirst({ where: { isPlatform: true }, select: { id: true } }))?.id;
    if (tenantId) institutions = await db.identityProvider.count({ where: { tenantId, enabled: true } });
  } catch {
    // Before the sign-on tables exist, just offer nothing extra.
  }
  return NextResponse.json({ google: googleConfigured(), passkeys: true, orcid, institutions }, { headers: { "Cache-Control": "no-store" } });
}
