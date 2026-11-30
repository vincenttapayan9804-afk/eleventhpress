import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/auth";
import { revokeOtherSessions } from "@/lib/user-sessions";
import { checkRateLimit } from "@/lib/ratelimit";
import { domainAllowed, parseScimToken, scimTokenMatches } from "@/lib/sso";
import { scimError, scimUser, parseScimUserBody, applyScimPatch, SCIM_LIST, DEACTIVATED_UNTIL } from "@/lib/scim";

export const dynamic = "force-dynamic";

/**
 * SCIM 2.0 user provisioning (RFC 7643/7644) for an institution's directory
 * (Microsoft Entra ID, Okta, Google, OneLogin…). Base URL:
 *   https://<site>/api/scim/v2      Authorization: Bearer scim_…
 * Supported: ServiceProviderConfig, ResourceTypes, Schemas, Users (list with
 * filter userName eq "…", get, create, replace, patch, delete). Groups are not
 * supported. Users are only ever created or changed inside the token's
 * institution and at its email domains; "delete" deactivates (signs out and
 * blocks sign-in) instead of erasing scholarly records. Administrators are
 * never changed through SCIM.
 */

const PROTECTED_ROLES = new Set(["SUPER_ADMIN", "TENANT_ADMIN"]);

async function auth(req: NextRequest) {
  const parsed = parseScimToken(req.headers.get("authorization"));
  if (!parsed) return { error: scimError(401, "Missing or malformed bearer token") } as const;
  const p = await db.identityProvider.findUnique({ where: { scimTokenPrefix: parsed.prefix } });
  if (!p || !scimTokenMatches(p.scimTokenHash, parsed.token)) return { error: scimError(401, "Invalid token") } as const;
  const rl = await checkRateLimit(`scim:${p.id}`, 600, 60);
  if (!rl.ok) return { error: scimError(429, "Too many requests") } as const;
  return { provider: p } as const;
}

type Prov = NonNullable<Awaited<ReturnType<typeof db.identityProvider.findUnique>>>;

async function findUser(p: Prov, id: string) {
  const u = await db.user.findUnique({ where: { id } });
  return u && u.tenantId === p.tenantId ? u : null;
}

async function externalIdOf(p: Prov, userId: string): Promise<string | null> {
  return (await db.externalIdentity.findFirst({ where: { providerId: p.id, userId }, select: { subject: true } }))?.subject ?? null;
}

async function setActive(userId: string, active: boolean) {
  await db.user.update({ where: { id: userId }, data: { lockedUntil: active ? null : DEACTIVATED_UNTIL } });
  if (!active) await revokeOtherSessions(userId);
}

async function audit(p: Prov, action: string, userId: string, meta: Record<string, unknown> = {}) {
  await db.auditLog.create({ data: { userId: null, tenantId: p.tenantId, action, entityType: "USER", entityId: userId, metadata: JSON.stringify({ via: "scim", providerId: p.id, ...meta }) } });
}

export async function GET(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const a = await auth(req);
  if ("error" in a) return a.error;
  const p = a.provider;
  const [res, id] = (await ctx.params).path;
  const base = `${req.nextUrl.origin}/api/scim/v2`;

  if (res === "ServiceProviderConfig") {
    return NextResponse.json({
      schemas: ["urn:ietf:params:scim:schemas:core:2.0:ServiceProviderConfig"],
      patch: { supported: true }, bulk: { supported: false, maxOperations: 0, maxPayloadSize: 0 }, filter: { supported: true, maxResults: 200 },
      changePassword: { supported: false }, sort: { supported: false }, etag: { supported: false },
      authenticationSchemes: [{ type: "oauthbearertoken", name: "Bearer token", description: "Token made in the dashboard under Integrations → Institutional sign-on" }],
    });
  }
  if (res === "ResourceTypes") {
    return NextResponse.json({ ...SCIM_LIST, totalResults: 1, Resources: [{ schemas: ["urn:ietf:params:scim:schemas:core:2.0:ResourceType"], id: "User", name: "User", endpoint: "/Users", schema: "urn:ietf:params:scim:schemas:core:2.0:User" }] });
  }
  if (res === "Schemas") {
    return NextResponse.json({ ...SCIM_LIST, totalResults: 1, Resources: [{ schemas: ["urn:ietf:params:scim:schemas:core:2.0:Schema"], id: "urn:ietf:params:scim:schemas:core:2.0:User", name: "User" }] });
  }
  if (res !== "Users") return scimError(404, "Not found");

  if (id) {
    const u = await findUser(p, id);
    if (!u) return scimError(404, "User not found");
    return NextResponse.json(scimUser(u, await externalIdOf(p, u.id), base));
  }
  const filter = req.nextUrl.searchParams.get("filter") ?? "";
  const m = /^\s*(userName|externalId|emails\.value)\s+eq\s+"([^"]{1,320})"\s*$/i.exec(filter);
  if (filter && !m) return scimError(400, 'Only filters like userName eq "…" or externalId eq "…" are supported', "invalidFilter");
  const start = Math.max(Number(req.nextUrl.searchParams.get("startIndex")) || 1, 1);
  const count = Math.min(Math.max(Number(req.nextUrl.searchParams.get("count")) || 100, 0), 200);
  let where: Record<string, unknown> = { tenantId: p.tenantId };
  if (m) {
    if (m[1].toLowerCase() === "externalid") {
      const link = await db.externalIdentity.findUnique({ where: { providerId_subject: { providerId: p.id, subject: m[2] } } });
      where = { ...where, id: link?.userId ?? "__none__" };
    } else {
      where = { ...where, email: { equals: m[2], mode: "insensitive" } };
    }
  }
  const [total, rows] = await Promise.all([db.user.count({ where }), db.user.findMany({ where, orderBy: { createdAt: "asc" }, skip: start - 1, take: count })]);
  const links = await db.externalIdentity.findMany({ where: { providerId: p.id, userId: { in: rows.map((r) => r.id) } } });
  const ext = new Map(links.map((l) => [l.userId, l.subject]));
  return NextResponse.json({ ...SCIM_LIST, totalResults: total, startIndex: start, itemsPerPage: rows.length, Resources: rows.map((u) => scimUser(u, ext.get(u.id) ?? null, base)) });
}

export async function POST(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const a = await auth(req);
  if ("error" in a) return a.error;
  const p = a.provider;
  const [res, id] = (await ctx.params).path;
  if (res !== "Users" || id) return scimError(404, "Not found");
  const body = parseScimUserBody(await req.json().catch(() => null));
  if ("error" in body) return scimError(400, body.error, "invalidValue");
  if (!domainAllowed(p.emailDomains, body.email)) return scimError(400, "The address isn't at one of this institution's domains", "invalidValue");
  const existing = await db.user.findFirst({ where: { email: { equals: body.email, mode: "insensitive" } } });
  if (existing) return scimError(409, "A user with this userName already exists", "uniqueness");
  const u = await db.user.create({
    data: { email: body.email, fullName: body.name, passwordHash: hashPassword(crypto.randomBytes(32).toString("hex")), role: p.defaultRole, tenantId: p.tenantId, emailVerifiedAt: new Date(), lockedUntil: body.active ? null : DEACTIVATED_UNTIL },
  });
  if (body.externalId) await db.externalIdentity.create({ data: { providerId: p.id, subject: body.externalId, userId: u.id } }).catch(() => {});
  await audit(p, "SCIM_USER_CREATED", u.id);
  return NextResponse.json(scimUser(u, body.externalId, `${req.nextUrl.origin}/api/scim/v2`), { status: 201 });
}

async function update(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }, mode: "PUT" | "PATCH") {
  const a = await auth(req);
  if ("error" in a) return a.error;
  const p = a.provider;
  const [res, id] = (await ctx.params).path;
  if (res !== "Users" || !id) return scimError(404, "Not found");
  const u = await findUser(p, id);
  if (!u) return scimError(404, "User not found");
  if (PROTECTED_ROLES.has(u.role)) return scimError(403, "Administrator accounts can't be changed through SCIM");
  const raw = await req.json().catch(() => null);
  const change = mode === "PUT" ? parseScimUserBody(raw) : applyScimPatch(raw);
  if ("error" in change) return scimError(400, change.error, "invalidValue");
  if (change.email && change.email.toLowerCase() !== u.email.toLowerCase()) {
    if (!domainAllowed(p.emailDomains, change.email)) return scimError(400, "The address isn't at one of this institution's domains", "invalidValue");
    if (await db.user.findFirst({ where: { email: { equals: change.email, mode: "insensitive" }, id: { not: u.id } } })) return scimError(409, "userName already in use", "uniqueness");
  }
  const updated = await db.user.update({ where: { id: u.id }, data: { ...(change.email ? { email: change.email } : {}), ...(change.name ? { fullName: change.name } : {}) } });
  if (change.active !== undefined) await setActive(u.id, change.active);
  if (change.externalId) {
    await db.externalIdentity.upsert({ where: { providerId_subject: { providerId: p.id, subject: change.externalId } }, create: { providerId: p.id, subject: change.externalId, userId: u.id }, update: {} }).catch(() => {});
  }
  await audit(p, change.active === false ? "SCIM_USER_DEACTIVATED" : "SCIM_USER_UPDATED", u.id, { active: change.active });
  const fresh = (await db.user.findUnique({ where: { id: u.id } })) ?? updated;
  return NextResponse.json(scimUser(fresh, await externalIdOf(p, u.id), `${req.nextUrl.origin}/api/scim/v2`));
}

export const PUT = (req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) => update(req, ctx, "PUT");
export const PATCH = (req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) => update(req, ctx, "PATCH");

export async function DELETE(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const a = await auth(req);
  if ("error" in a) return a.error;
  const p = a.provider;
  const [res, id] = (await ctx.params).path;
  if (res !== "Users" || !id) return scimError(404, "Not found");
  const u = await findUser(p, id);
  if (!u) return scimError(404, "User not found");
  if (PROTECTED_ROLES.has(u.role)) return scimError(403, "Administrator accounts can't be changed through SCIM");
  await setActive(u.id, false);
  await audit(p, "SCIM_USER_DEACTIVATED", u.id, { deleteRequest: true });
  return new NextResponse(null, { status: 204 });
}
