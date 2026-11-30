import { db } from "@/lib/db";
import type { SessionPayload } from "@/lib/auth";

/**
 * Which tenant an integrations request manages. A tenant admin manages only
 * their own tenant. The platform super admin manages the platform tenant
 * (eleventhpress.com itself), or another tenant when asked for it by id.
 */
export async function integrationTenantId(session: SessionPayload, requested: string | null): Promise<string | null> {
  if (session.role === "TENANT_ADMIN") return session.tenantId ?? null;
  if (session.role !== "SUPER_ADMIN") return null;
  if (requested) {
    const t = await db.tenant.findUnique({ where: { id: requested }, select: { id: true } });
    return t?.id ?? null;
  }
  if (session.tenantId) return session.tenantId;
  const platform = await db.tenant.findFirst({ where: { isPlatform: true }, select: { id: true } });
  return platform?.id ?? null;
}

/** Journal filter for a tenant's own articles. The platform tenant also owns journals with no tenant. */
export async function journalWhereForTenant(tenantId: string): Promise<{ tenantId: string } | { OR: ({ tenantId: string } | { tenantId: null })[] }> {
  const t = await db.tenant.findUnique({ where: { id: tenantId }, select: { isPlatform: true } });
  return t?.isPlatform ? { OR: [{ tenantId }, { tenantId: null }] } : { tenantId };
}

/** Audit-log filter for a tenant. The platform tenant also owns entries with no tenant (platform-level actions). */
export async function auditWhereForTenant(tenantId: string): Promise<{ tenantId: string } | { OR: ({ tenantId: string } | { tenantId: null })[] }> {
  return journalWhereForTenant(tenantId);
}
