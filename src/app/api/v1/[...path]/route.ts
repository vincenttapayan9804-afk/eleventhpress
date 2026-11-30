import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { authenticateApiKey, type ApiScope } from "@/lib/api-keys";
import { auditWhereForTenant, journalWhereForTenant } from "@/lib/integrations-server";
import { auditRowsToCsv, parseAuditQuery } from "@/lib/audit-export";
import { checkRateLimit } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";

/**
 * /api/v1 — the authenticated API for an institution's own systems.
 * Authenticate with "Authorization: Bearer ep_…" (keys are made in the
 * dashboard under Integrations). Every answer is limited to the key's own
 * institution. Read-only.
 *
 *   GET /api/v1/me                      the key's institution and permissions
 *   GET /api/v1/articles                manuscripts and articles (articles:read)
 *   GET /api/v1/audit-log[.csv]         audit log (audit:read)
 *
 * Lists are newest first and paged with ?limit (max 200) and ?cursor (the
 * nextCursor of the previous page).
 */
const ROUTES: Record<string, ApiScope | null> = { me: null, articles: "articles:read", "audit-log": "audit:read", "audit-log.csv": "audit:read" };

function err(status: number, error: string) {
  return NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
}

export async function GET(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  const name = path.join("/");
  if (!(name in ROUTES)) return err(404, "Unknown endpoint. See /api/v1/me.");
  const scope = ROUTES[name];
  const auth = await authenticateApiKey(req.headers, scope);
  if (!auth.ok) return err(auth.status, auth.error);
  const tenantId = auth.tenantId;
  // 300 requests a minute per key.
  const rl = await checkRateLimit(`api-v1:${auth.keyId}`, 300, 60);
  if (!rl.ok) return err(429, "Too many requests. Wait a minute and try again.");
  const url = new URL(req.url);
  const limit = Math.min(Math.max(Number(url.searchParams.get("limit")) || 50, 1), 200);
  const cursor = url.searchParams.get("cursor");

  if (name === "me") {
    const key = await db.apiKey.findUnique({ where: { id: auth.keyId }, select: { name: true, prefix: true, scopes: true, expiresAt: true } });
    const tenant = await db.tenant.findUnique({ where: { id: tenantId }, select: { id: true, name: true, slug: true } });
    return NextResponse.json({ institution: tenant, key: key && { name: key.name, prefix: key.prefix, scopes: key.scopes.split(" "), expiresAt: key.expiresAt } });
  }

  if (name === "articles") {
    const status = url.searchParams.get("status");
    const rows = await db.article.findMany({
      where: { journal: await journalWhereForTenant(tenantId), ...(status ? { status } : {}) },
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      select: { id: true, title: true, status: true, doi: true, journalId: true, submittedAt: true, acceptedAt: true, publishedAt: true, createdAt: true, updatedAt: true },
    });
    const page = rows.slice(0, limit);
    return NextResponse.json({ data: page, nextCursor: rows.length > limit ? page[page.length - 1].id : null });
  }

  // audit-log and audit-log.csv
  const q = parseAuditQuery(url.searchParams);
  if ("error" in q) return err(400, q.error);
  const rows = await db.auditLog.findMany({
    where: { ...(await auditWhereForTenant(tenantId)), ...(q.since || q.until ? { createdAt: { ...(q.since ? { gte: q.since } : {}), ...(q.until ? { lt: q.until } : {}) } } : {}), ...(q.action ? { action: q.action } : {}) },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: name.endsWith(".csv") ? 10_000 : limit + 1,
    ...(cursor && !name.endsWith(".csv") ? { cursor: { id: cursor }, skip: 1 } : {}),
    select: { id: true, createdAt: true, action: true, entityType: true, entityId: true, articleId: true, userId: true, metadata: true },
  });
  if (name.endsWith(".csv")) {
    return new NextResponse(auditRowsToCsv(rows), { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="audit-log.csv"', "cache-control": "no-store" } });
  }
  const page = rows.slice(0, limit);
  return NextResponse.json({ data: page, nextCursor: rows.length > limit ? page[page.length - 1].id : null });
}
