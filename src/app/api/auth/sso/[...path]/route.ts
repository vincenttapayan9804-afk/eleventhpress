import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { resolveTenantFromHeaders } from "@/lib/tenant";
import { checkRateLimit } from "@/lib/ratelimit";
import { extractRequestIp } from "@/lib/institutions";
import { domainOf } from "@/lib/sso";
import { completeSsoSignIn, oidcFinish, oidcStart, originOf, samlAssertion, samlFor, ssoError, type Provider } from "@/lib/sso-server";

export const dynamic = "force-dynamic";

/**
 * Institutional sign-on.
 *   GET  /api/auth/sso/discover?email=…        which provider (if any) covers this address on this site
 *   GET  /api/auth/sso/start/<providerId>       sends the browser to the institution
 *   GET  /api/auth/sso/oidc/callback/<id>       OIDC return
 *   POST /api/auth/sso/saml/acs/<id>            SAML return (assertion consumer service)
 *   GET  /api/auth/sso/saml/metadata/<id>       this site's SAML service-provider metadata
 * A provider only works on its own institution's site.
 */

async function siteTenantId(req: NextRequest): Promise<string | null> {
  const t = await resolveTenantFromHeaders(req.headers);
  if (t?.id) return t.id;
  return (await db.tenant.findFirst({ where: { isPlatform: true }, select: { id: true } }))?.id ?? null;
}

async function providerForSite(req: NextRequest, id: string | undefined, { requireEnabled = true } = {}): Promise<Provider | null> {
  if (!id) return null;
  const p = await db.identityProvider.findUnique({ where: { id } });
  if (!p || (requireEnabled && !p.enabled)) return null;
  return p.tenantId === (await siteTenantId(req)) ? p : null;
}

export async function GET(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const [a, b, c] = (await ctx.params).path;
  const origin = originOf(req);

  if (a === "discover") {
    const rl = await checkRateLimit(`sso-discover:${extractRequestIp(req.headers)}`, 30, 60);
    if (!rl.ok) return NextResponse.json({ provider: null }, { status: 429 });
    const domain = domainOf(req.nextUrl.searchParams.get("email") ?? "");
    const tenantId = await siteTenantId(req);
    if (!domain || !tenantId) return NextResponse.json({ provider: null });
    const list = await db.identityProvider.findMany({ where: { tenantId, enabled: true }, select: { id: true, name: true, emailDomains: true, enforce: true } });
    const p = list.find((x) => x.emailDomains.split(/\s+/).includes(domain));
    return NextResponse.json({ provider: p ? { id: p.id, name: p.name, enforce: p.enforce, startUrl: `/api/auth/sso/start/${p.id}` } : null }, { headers: { "Cache-Control": "no-store" } });
  }

  if (a === "start") {
    const p = await providerForSite(req, b);
    if (!p) return ssoError(req, "This institutional sign-in isn't available here");
    try {
      if (p.type === "OIDC") return NextResponse.redirect(await oidcStart(p, origin), 303);
      const url = await samlFor(p, origin).getAuthorizeUrlAsync("", undefined, {});
      return NextResponse.redirect(url, 303);
    } catch (e) {
      console.error("[sso] could not start", e);
      return ssoError(req, "We couldn't reach your institution's sign-in service. Please try again later.");
    }
  }

  if (a === "oidc" && b === "callback") {
    const p = await providerForSite(req, c);
    if (!p || p.type !== "OIDC") return ssoError(req, "This institutional sign-in isn't available here");
    if (req.nextUrl.searchParams.get("error")) return ssoError(req, "Sign-in was cancelled or refused by your institution");
    try {
      return await completeSsoSignIn(req, p, await oidcFinish(p, req, origin));
    } catch (e) {
      console.error("[sso] OIDC callback failed", e);
      return ssoError(req, e instanceof Error && /expired|match/.test(e.message) ? e.message : "Your institution's sign-in could not be verified");
    }
  }

  if (a === "saml" && b === "metadata") {
    const p = await providerForSite(req, c, { requireEnabled: false });
    if (!p || p.type !== "SAML") return NextResponse.json({ error: "Not found" }, { status: 404 });
    const xml = samlFor(p, origin).generateServiceProviderMetadata(null, null);
    return new NextResponse(xml, { headers: { "content-type": "application/samlmetadata+xml; charset=utf-8" } });
  }

  return NextResponse.json({ error: "Not found" }, { status: 404 });
}

export async function POST(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const [a, b, c] = (await ctx.params).path;
  if (!(a === "saml" && b === "acs")) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const p = await providerForSite(req, c);
  if (!p || p.type !== "SAML") return ssoError(req, "This institutional sign-in isn't available here");
  const form = await req.formData().catch(() => null);
  const SAMLResponse = form?.get("SAMLResponse");
  if (typeof SAMLResponse !== "string" || SAMLResponse.length > 500_000) return ssoError(req, "No sign-in response was received");
  try {
    const { profile, loggedOut } = await samlFor(p, originOf(req)).validatePostResponseAsync({ SAMLResponse, RelayState: String(form?.get("RelayState") ?? "") });
    if (loggedOut || !profile) return ssoError(req, "No signed-in identity was received");
    return await completeSsoSignIn(req, p, samlAssertion(profile as unknown as Record<string, unknown>));
  } catch (e) {
    console.error("[sso] SAML response rejected", e);
    return ssoError(req, "Your institution's sign-in could not be verified");
  }
}
