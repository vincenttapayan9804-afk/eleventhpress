import { db } from "@/lib/db";

/** Writes one audit-log row for a register change. Never includes policy text or secrets. */
export async function auditCompliance(userId: string, action: string, entityId: string, metadata: Record<string, unknown>) {
  await db.auditLog.create({
    data: { userId, action, entityType: "COMPLIANCE", entityId, metadata: JSON.stringify(metadata) },
  });
}

/**
 * Who counts as the platform owner: a super admin with no tenant, or one in the
 * platform's own tenant. (Every account is given a tenant on deploy, so testing
 * for "no tenant" alone finds nobody on the live site.)
 */
export const PLATFORM_OWNER_WHERE = { role: "SUPER_ADMIN", OR: [{ tenantId: null }, { tenant: { isPlatform: true } }] };
