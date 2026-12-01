import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { parseBody } from "@/lib/validate";
import { encryptField, decryptField } from "@/lib/field-encryption";
import { API_SCOPES, cleanScopes, generateApiKey } from "@/lib/api-keys";
import { WEBHOOK_EVENTS, cleanEvents, deliverPending, enqueueEvent, newWebhookSecret, webhookUrlProblem } from "@/lib/webhooks";
import { auditWhereForTenant, integrationTenantId } from "@/lib/integrations-server";
import { auditRowsToCsv, parseAuditQuery } from "@/lib/audit-export";
import { configuredNetworks } from "@/lib/social-posting";

export const dynamic = "force-dynamic";

const ADMIN_ROLES = ["TENANT_ADMIN", "SUPER_ADMIN"] as const;
const MAX_KEYS = 20;
const MAX_ENDPOINTS = 10;

async function context(req: NextRequest) {
  const auth = requireRole(req.headers, ADMIN_ROLES);
  if (!auth.ok) return { error: NextResponse.json({ error: auth.error }, { status: auth.status }) } as const;
  const tenantId = await integrationTenantId(auth.session, new URL(req.url).searchParams.get("tenantId"));
  if (!tenantId) return { error: NextResponse.json({ error: "No institution for this account" }, { status: 400 }) } as const;
  return { session: auth.session, tenantId } as const;
}

async function audit(userId: string, tenantId: string, action: string, entityId: string, meta: Record<string, unknown>) {
  await db.auditLog.create({ data: { userId, tenantId, action, entityType: "INTEGRATION", entityId, metadata: JSON.stringify(meta) } });
}

/**
 * GET /api/integrations — the tenant's API keys (never the keys themselves),
 * webhook endpoints (never their secrets) and the last 50 deliveries.
 */
export async function GET(req: NextRequest) {
  const ctx = await context(req);
  if ("error" in ctx) return ctx.error;
  const params = new URL(req.url).searchParams;
  // ?export=audit.csv — download the institution's audit log (up to 10,000 rows).
  if (params.get("export") === "audit.csv") {
    const q = parseAuditQuery(params);
    if ("error" in q) return NextResponse.json({ error: q.error }, { status: 400 });
    const rows = await db.auditLog.findMany({
      where: { ...(await auditWhereForTenant(ctx.tenantId)), ...(q.since || q.until ? { createdAt: { ...(q.since ? { gte: q.since } : {}), ...(q.until ? { lt: q.until } : {}) } } : {}), ...(q.action ? { action: q.action } : {}) },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 10_000,
      select: { id: true, createdAt: true, action: true, entityType: true, entityId: true, articleId: true, userId: true, metadata: true },
    });
    await audit(ctx.session.userId, ctx.tenantId, "AUDIT_LOG_EXPORTED", ctx.tenantId, { rows: rows.length, since: q.since, until: q.until, action: q.action });
    return new NextResponse(auditRowsToCsv(rows), { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="audit-log-${new Date().toISOString().slice(0, 10)}.csv"`, "cache-control": "no-store" } });
  }
  const [keys, endpoints] = await Promise.all([
    db.apiKey.findMany({ where: { tenantId: ctx.tenantId }, orderBy: { createdAt: "desc" }, select: { id: true, name: true, prefix: true, scopes: true, createdAt: true, lastUsedAt: true, expiresAt: true, revokedAt: true } }),
    db.webhookEndpoint.findMany({ where: { tenantId: ctx.tenantId }, orderBy: { createdAt: "desc" }, select: { id: true, url: true, description: true, events: true, active: true, createdAt: true, consecutiveFailures: true, lastSuccessAt: true, lastFailureAt: true, disabledReason: true } }),
  ]);
  const deliveries = endpoints.length
    ? await db.webhookDelivery.findMany({
        where: { endpointId: { in: endpoints.map((e) => e.id) } },
        orderBy: { createdAt: "desc" },
        take: 50,
        select: { id: true, endpointId: true, event: true, status: true, attempts: true, responseStatus: true, error: true, createdAt: true, deliveredAt: true, nextAttemptAt: true },
      })
    : [];
  const isPlatform = !!(await db.tenant.findUnique({ where: { id: ctx.tenantId }, select: { isPlatform: true } }))?.isPlatform;
  // security.alert is about the whole platform, so only the platform itself can subscribe to it.
  const events = WEBHOOK_EVENTS.filter((e) => e !== "webhook.test" && (isPlatform || e !== "security.alert"));
  // Automatic social posts are the platform's own accounts, so only the platform sees them.
  const social = isPlatform
    ? {
        networks: configuredNetworks(),
        recent: await db.socialPost.findMany({ orderBy: { createdAt: "desc" }, take: 10, select: { articleId: true, network: true, status: true, url: true, error: true, attempts: true, createdAt: true } }),
      }
    : null;
  return NextResponse.json({ tenantId: ctx.tenantId, scopes: API_SCOPES, events, keys, endpoints, deliveries, social });
}

const Action = z.discriminatedUnion("action", [
  z.object({ action: z.literal("create_key"), name: z.string().trim().min(2).max(80), scopes: z.array(z.string()).min(1), expiresInDays: z.number().int().min(1).max(730).optional() }),
  z.object({ action: z.literal("revoke_key"), id: z.string().min(1) }),
  z.object({ action: z.literal("create_endpoint"), url: z.string().trim().max(500), description: z.string().trim().max(200).optional(), events: z.array(z.string()).min(1) }),
  z.object({ action: z.literal("update_endpoint"), id: z.string().min(1), events: z.array(z.string()).min(1).optional(), active: z.boolean().optional(), description: z.string().trim().max(200).optional() }),
  z.object({ action: z.literal("delete_endpoint"), id: z.string().min(1) }),
  z.object({ action: z.literal("rotate_secret"), id: z.string().min(1) }),
  z.object({ action: z.literal("reveal_secret"), id: z.string().min(1) }),
  z.object({ action: z.literal("send_test"), id: z.string().min(1) }),
  z.object({ action: z.literal("retry"), deliveryId: z.string().min(1) }),
]);

/** POST /api/integrations { action, … } — every change is written to the audit log. */
export async function POST(req: NextRequest) {
  const ctx = await context(req);
  if ("error" in ctx) return ctx.error;
  // Keys and webhooks hand data to outside systems: only accounts with
  // two-step sign-in switched on may change them (the dashboard enforces this
  // on screen; this enforces it for direct API calls too).
  const me = await db.user.findUnique({ where: { id: ctx.session.userId }, select: { twoFactorEnabled: true } });
  if (!me?.twoFactorEnabled) return NextResponse.json({ error: "Turn on two-step sign-in for your account first." }, { status: 403 });
  const parsed = await parseBody(req, Action);
  if (!parsed.ok) return parsed.response;
  const body = parsed.data;
  const { tenantId, session } = ctx;
  const ownEndpoint = async (id: string) => db.webhookEndpoint.findFirst({ where: { id, tenantId } });

  switch (body.action) {
    case "create_key": {
      const scopes = cleanScopes(body.scopes);
      if (!scopes.length) return NextResponse.json({ error: "Choose at least one permission" }, { status: 400 });
      if ((await db.apiKey.count({ where: { tenantId, revokedAt: null } })) >= MAX_KEYS) {
        return NextResponse.json({ error: `You can have up to ${MAX_KEYS} active keys. Revoke one first.` }, { status: 400 });
      }
      const { key, prefix, hash } = generateApiKey();
      const row = await db.apiKey.create({
        data: { tenantId, name: body.name, prefix, keyHash: hash, scopes: scopes.join(" "), createdById: session.userId, expiresAt: body.expiresInDays ? new Date(Date.now() + body.expiresInDays * 86_400_000) : null },
      });
      await audit(session.userId, tenantId, "API_KEY_CREATED", row.id, { name: body.name, prefix, scopes });
      return NextResponse.json({ id: row.id, key, prefix, note: "Copy this key now. It will not be shown again." }, { status: 201 });
    }
    case "revoke_key": {
      const k = await db.apiKey.findFirst({ where: { id: body.id, tenantId } });
      if (!k) return NextResponse.json({ error: "Key not found" }, { status: 404 });
      if (!k.revokedAt) await db.apiKey.update({ where: { id: k.id }, data: { revokedAt: new Date() } });
      await audit(session.userId, tenantId, "API_KEY_REVOKED", k.id, { prefix: k.prefix });
      return NextResponse.json({ ok: true });
    }
    case "create_endpoint": {
      const problem = webhookUrlProblem(body.url);
      if (problem) return NextResponse.json({ error: problem }, { status: 400 });
      const isPlatform = !!(await db.tenant.findUnique({ where: { id: tenantId }, select: { isPlatform: true } }))?.isPlatform;
      const events = cleanEvents(body.events).filter((e) => isPlatform || e !== "security.alert");
      if (!events.length) return NextResponse.json({ error: "Choose at least one event" }, { status: 400 });
      if ((await db.webhookEndpoint.count({ where: { tenantId } })) >= MAX_ENDPOINTS) {
        return NextResponse.json({ error: `You can have up to ${MAX_ENDPOINTS} webhook addresses.` }, { status: 400 });
      }
      const secret = newWebhookSecret();
      const row = await db.webhookEndpoint.create({ data: { tenantId, url: body.url, description: body.description || null, events: events.join(" "), secretEnc: encryptField(secret), createdById: session.userId } });
      await audit(session.userId, tenantId, "WEBHOOK_CREATED", row.id, { url: body.url, events });
      return NextResponse.json({ id: row.id, secret, note: "Use this secret to check the Eleventh-Press-Signature header. You can show it again later." }, { status: 201 });
    }
    case "update_endpoint": {
      const ep = await ownEndpoint(body.id);
      if (!ep) return NextResponse.json({ error: "Webhook not found" }, { status: 404 });
      const events = body.events ? cleanEvents(body.events) : null;
      if (events && !events.length) return NextResponse.json({ error: "Choose at least one event" }, { status: 400 });
      await db.webhookEndpoint.update({
        where: { id: ep.id },
        data: {
          ...(events ? { events: events.join(" ") } : {}),
          ...(body.description !== undefined ? { description: body.description || null } : {}),
          // Switching an endpoint back on clears the automatic switch-off.
          ...(body.active !== undefined ? { active: body.active, ...(body.active ? { disabledReason: null, consecutiveFailures: 0 } : {}) } : {}),
        },
      });
      await audit(session.userId, tenantId, "WEBHOOK_UPDATED", ep.id, { events, active: body.active });
      return NextResponse.json({ ok: true });
    }
    case "delete_endpoint": {
      const ep = await ownEndpoint(body.id);
      if (!ep) return NextResponse.json({ error: "Webhook not found" }, { status: 404 });
      await db.webhookEndpoint.delete({ where: { id: ep.id } });
      await audit(session.userId, tenantId, "WEBHOOK_DELETED", ep.id, { url: ep.url });
      return NextResponse.json({ ok: true });
    }
    case "rotate_secret": {
      const ep = await ownEndpoint(body.id);
      if (!ep) return NextResponse.json({ error: "Webhook not found" }, { status: 404 });
      const secret = newWebhookSecret();
      await db.webhookEndpoint.update({ where: { id: ep.id }, data: { secretEnc: encryptField(secret) } });
      await audit(session.userId, tenantId, "WEBHOOK_SECRET_ROTATED", ep.id, {});
      return NextResponse.json({ secret });
    }
    case "reveal_secret": {
      const ep = await ownEndpoint(body.id);
      if (!ep) return NextResponse.json({ error: "Webhook not found" }, { status: 404 });
      await audit(session.userId, tenantId, "WEBHOOK_SECRET_VIEWED", ep.id, {});
      return NextResponse.json({ secret: decryptField(ep.secretEnc) });
    }
    case "send_test": {
      const ep = await ownEndpoint(body.id);
      if (!ep) return NextResponse.json({ error: "Webhook not found" }, { status: 404 });
      if (!ep.active) return NextResponse.json({ error: "Switch the webhook on first" }, { status: 400 });
      const ids = await enqueueEvent(tenantId, "webhook.test", { message: "Test message from Eleventh Press", endpointId: ep.id });
      const mine = (await db.webhookDelivery.findMany({ where: { id: { in: ids }, endpointId: ep.id }, select: { id: true } })).map((d) => d.id);
      // Only this endpoint should get the test: drop the copies queued for the others.
      await db.webhookDelivery.deleteMany({ where: { id: { in: ids.filter((i) => !mine.includes(i)) } } });
      await deliverPending({ ids: mine });
      const d = await db.webhookDelivery.findFirst({ where: { id: { in: mine } }, select: { status: true, responseStatus: true, error: true } });
      return NextResponse.json({ delivered: d?.status === "DELIVERED", status: d?.responseStatus ?? null, error: d?.error ?? null });
    }
    case "retry": {
      const d = await db.webhookDelivery.findFirst({ where: { id: body.deliveryId, endpoint: { tenantId } } });
      if (!d) return NextResponse.json({ error: "Delivery not found" }, { status: 404 });
      if (d.status === "DELIVERED") return NextResponse.json({ error: "Already delivered" }, { status: 400 });
      await db.webhookDelivery.update({ where: { id: d.id }, data: { status: "PENDING", nextAttemptAt: new Date() } });
      await deliverPending({ ids: [d.id] });
      const after = await db.webhookDelivery.findUnique({ where: { id: d.id }, select: { status: true, responseStatus: true, error: true } });
      return NextResponse.json(after);
    }
  }
}
