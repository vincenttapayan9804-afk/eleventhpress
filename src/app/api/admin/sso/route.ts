import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { parseBody } from "@/lib/validate";
import { encryptField } from "@/lib/field-encryption";
import { integrationTenantId } from "@/lib/integrations-server";
import { cleanCert, cleanDomains, generateScimToken, ssoUrlProblem, SSO_CREATE_ROLES } from "@/lib/sso";

export const dynamic = "force-dynamic";

/**
 * Institutional sign-on settings for one institution (tenant admins: their
 * own; the platform admin: the platform, or ?tenantId=…). Secrets are never
 * returned. Changes need two-step sign-in and are written to the audit log.
 */
async function context(req: NextRequest) {
  const auth = requireRole(req.headers, ["TENANT_ADMIN", "SUPER_ADMIN"]);
  if (!auth.ok) return { error: NextResponse.json({ error: auth.error }, { status: auth.status }) } as const;
  const tenantId = await integrationTenantId(auth.session, new URL(req.url).searchParams.get("tenantId"));
  if (!tenantId) return { error: NextResponse.json({ error: "No institution for this account" }, { status: 400 }) } as const;
  return { session: auth.session, tenantId } as const;
}

export async function GET(req: NextRequest) {
  const ctx = await context(req);
  if ("error" in ctx) return ctx.error;
  const rows = await db.identityProvider.findMany({ where: { tenantId: ctx.tenantId }, orderBy: { createdAt: "asc" } });
  const origin = req.nextUrl.origin;
  const counts = await db.externalIdentity.groupBy({ by: ["providerId"], where: { providerId: { in: rows.map((r) => r.id) } }, _count: true });
  const providers = rows.map((p) => ({
    id: p.id, type: p.type, name: p.name, enabled: p.enabled, emailDomains: p.emailDomains, defaultRole: p.defaultRole, autoCreate: p.autoCreate, enforce: p.enforce,
    issuer: p.issuer, clientId: p.clientId, hasClientSecret: !!p.clientSecretEnc,
    samlEntryPoint: p.samlEntryPoint, samlIdpIssuer: p.samlIdpIssuer, hasSamlCert: !!p.samlIdpCert,
    hasScimToken: !!p.scimTokenHash, linkedAccounts: counts.find((c) => c.providerId === p.id)?._count ?? 0,
    // What the institution's IT team needs to set up their side.
    setup: p.type === "OIDC"
      ? { redirectUri: `${origin}/api/auth/sso/oidc/callback/${p.id}` }
      : { metadataUrl: `${origin}/api/auth/sso/saml/metadata/${p.id}`, entityId: `${origin}/api/auth/sso/saml/metadata/${p.id}`, acsUrl: `${origin}/api/auth/sso/saml/acs/${p.id}` },
    scimBaseUrl: `${origin}/api/scim/v2`,
  }));
  return NextResponse.json({ providers });
}

const Save = z.object({
  action: z.literal("save"),
  id: z.string().optional(),
  type: z.enum(["OIDC", "SAML"]),
  name: z.string().trim().min(2).max(80),
  emailDomains: z.string().max(1000),
  defaultRole: z.enum(SSO_CREATE_ROLES),
  autoCreate: z.boolean(),
  enforce: z.boolean(),
  enabled: z.boolean(),
  issuer: z.string().trim().max(500).optional(),
  clientId: z.string().trim().max(300).optional(),
  clientSecret: z.string().max(2000).optional(),
  samlEntryPoint: z.string().trim().max(1000).optional(),
  samlIdpIssuer: z.string().trim().max(500).optional(),
  samlIdpCert: z.string().max(20000).optional(),
});
const Action = z.union([Save, z.object({ action: z.enum(["delete", "scim_token", "scim_revoke"]), id: z.string().min(1) })]);

export async function POST(req: NextRequest) {
  const ctx = await context(req);
  if ("error" in ctx) return ctx.error;
  const me = await db.user.findUnique({ where: { id: ctx.session.userId }, select: { twoFactorEnabled: true } });
  if (!me?.twoFactorEnabled) return NextResponse.json({ error: "Turn on two-step sign-in for your account first." }, { status: 403 });
  const parsed = await parseBody(req, Action);
  if (!parsed.ok) return parsed.response;
  const body = parsed.data;
  const { tenantId, session } = ctx;
  const audit = (action: string, entityId: string, meta: Record<string, unknown>) =>
    db.auditLog.create({ data: { userId: session.userId, tenantId, action, entityType: "SSO", entityId, metadata: JSON.stringify(meta) } });

  if (body.action !== "save") {
    const p = await db.identityProvider.findFirst({ where: { id: body.id, tenantId } });
    if (!p) return NextResponse.json({ error: "Not found" }, { status: 404 });
    if (body.action === "delete") {
      await db.identityProvider.delete({ where: { id: p.id } });
      await audit("SSO_PROVIDER_DELETED", p.id, { name: p.name });
      return NextResponse.json({ ok: true });
    }
    if (body.action === "scim_revoke") {
      await db.identityProvider.update({ where: { id: p.id }, data: { scimTokenHash: null, scimTokenPrefix: null } });
      await audit("SCIM_TOKEN_REVOKED", p.id, {});
      return NextResponse.json({ ok: true });
    }
    const t = generateScimToken();
    await db.identityProvider.update({ where: { id: p.id }, data: { scimTokenHash: t.hash, scimTokenPrefix: t.prefix } });
    await audit("SCIM_TOKEN_CREATED", p.id, { prefix: t.prefix });
    return NextResponse.json({ token: t.token, note: "Copy this token into your directory's provisioning settings now. It will not be shown again." });
  }

  const domains = cleanDomains(body.emailDomains);
  if (!domains.length) return NextResponse.json({ error: "Enter at least one email domain, such as university.edu" }, { status: 400 });
  // A domain can belong to only one institution's sign-on.
  const others = await db.identityProvider.findMany({ where: { tenantId: { not: tenantId } }, select: { emailDomains: true } });
  const taken = domains.filter((d) => others.some((o) => o.emailDomains.split(/\s+/).includes(d)));
  if (taken.length) return NextResponse.json({ error: `Already used by another institution: ${taken.join(", ")}` }, { status: 400 });

  const existing = body.id ? await db.identityProvider.findFirst({ where: { id: body.id, tenantId } }) : null;
  if (body.id && !existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const data: Record<string, unknown> = { type: body.type, name: body.name, emailDomains: domains.join(" "), defaultRole: body.defaultRole, autoCreate: body.autoCreate, enforce: body.enforce, enabled: body.enabled };
  if (body.type === "OIDC") {
    const problem = ssoUrlProblem(body.issuer, "issuer address");
    if (problem) return NextResponse.json({ error: problem }, { status: 400 });
    if (!body.clientId) return NextResponse.json({ error: "Enter the client ID" }, { status: 400 });
    Object.assign(data, { issuer: body.issuer!.replace(/\/+$/, ""), clientId: body.clientId, samlEntryPoint: null, samlIdpIssuer: null, samlIdpCert: null });
    if (body.clientSecret) data.clientSecretEnc = encryptField(body.clientSecret);
    else if (!existing?.clientSecretEnc) return NextResponse.json({ error: "Enter the client secret" }, { status: 400 });
  } else {
    const problem = ssoUrlProblem(body.samlEntryPoint, "sign-in (SSO) address");
    if (problem) return NextResponse.json({ error: problem }, { status: 400 });
    if (!body.samlIdpIssuer) return NextResponse.json({ error: "Enter the identity provider's entity ID" }, { status: 400 });
    Object.assign(data, { samlEntryPoint: body.samlEntryPoint, samlIdpIssuer: body.samlIdpIssuer, issuer: null, clientId: null, clientSecretEnc: null });
    if (body.samlIdpCert) {
      const cert = cleanCert(body.samlIdpCert);
      if (!cert) return NextResponse.json({ error: "The signing certificate isn't a valid X.509 certificate" }, { status: 400 });
      data.samlIdpCert = cert;
    } else if (!existing?.samlIdpCert) return NextResponse.json({ error: "Paste the identity provider's signing certificate" }, { status: 400 });
  }

  const row = existing
    ? await db.identityProvider.update({ where: { id: existing.id }, data })
    : await db.identityProvider.create({ data: { ...(data as { type: string; name: string; emailDomains: string }), tenantId } });
  await audit(existing ? "SSO_PROVIDER_UPDATED" : "SSO_PROVIDER_CREATED", row.id, { type: body.type, name: body.name, domains, enabled: body.enabled, enforce: body.enforce });
  return NextResponse.json({ id: row.id }, { status: existing ? 200 : 201 });
}
