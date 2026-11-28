/**
 * Temporary role grants (Phase 4 hardening).
 *
 * A privileged role (editor, super admin and so on) can be given for a set
 * number of days. When the time is up, the daily job puts the account back
 * on the role it had before, signs it out so the old role stops working
 * straight away, and records the change in the audit log. A permanent grant
 * is still the default; nothing expires unless the admin asks for it.
 */
import { db } from "@/lib/db";
import { notify } from "@/lib/notify";

const DAY = 86_400_000;
export const MAX_EXPIRY_DAYS = 365;
/** Roles with no special access: giving these for a limited time makes no sense. */
const PLAIN_ROLES = new Set(["READER", "AUTHOR"]);

/** Whether a role is worth putting on a timer. */
export function canExpire(role: string): boolean {
  return !PLAIN_ROLES.has(role);
}

export function expiryDate(days: number, now = new Date()): Date {
  return new Date(now.getTime() + days * DAY);
}

/**
 * Works out what to store when a role is set.
 *  - `days` given for a privileged role: expires then, and goes back to the
 *    role held before. If the account was already on a timed grant, it goes
 *    back to the original role, not to the earlier timed one.
 *  - otherwise: any pending expiry is cleared.
 */
export function planRoleChange(opts: {
  newRole: string;
  days?: number;
  current: { role: string; roleRevertTo: string | null; roleExpiresAt: Date | null };
  now?: Date;
}): { roleExpiresAt: Date | null; roleRevertTo: string | null } | { error: string } {
  const { newRole, days, current } = opts;
  if (days === undefined) return { roleExpiresAt: null, roleRevertTo: null };
  if (!Number.isInteger(days) || days < 1 || days > MAX_EXPIRY_DAYS) return { error: `days must be a whole number from 1 to ${MAX_EXPIRY_DAYS}` };
  if (!canExpire(newRole)) return { error: "A time limit only applies to roles with special access" };
  const base = current.roleExpiresAt && current.roleRevertTo ? current.roleRevertTo : current.role;
  if (base === newRole) return { error: "The account already has that role, so there is nothing to put back afterwards" };
  return { roleExpiresAt: expiryDate(days, opts.now), roleRevertTo: base };
}

/** Run from /api/cron/sweep-all. Ends every temporary grant whose time has passed. */
export async function sweepExpiredRoles(now = new Date()): Promise<{ expired: number }> {
  const due = await db.user.findMany({
    where: { roleExpiresAt: { not: null, lte: now }, roleRevertTo: { not: null } },
    select: { id: true, role: true, roleRevertTo: true },
    take: 500,
  });
  let expired = 0;
  for (const u of due) {
    const back = u.roleRevertTo as string;
    await db.user.update({ where: { id: u.id }, data: { role: back, roleExpiresAt: null, roleRevertTo: null } });
    // Sign the account out everywhere so the old role in an open session stops working now.
    try {
      const { revokeOtherSessions } = await import("@/lib/user-sessions");
      await revokeOtherSessions(u.id);
    } catch {
      // The role is already changed in the database; sessions end by themselves within 7 days.
    }
    await db.auditLog.create({
      data: { userId: null, action: "ROLE_EXPIRED", entityType: "USER", entityId: u.id, metadata: JSON.stringify({ from: u.role, to: back }) },
    });
    await notify({ userId: u.id, type: "INFO", title: "Your temporary access has ended", message: `Your temporary ${u.role.toLowerCase().replace(/_/g, " ")} access has ended. Your account is back to ${back.toLowerCase().replace(/_/g, " ")}. Please sign in again.` }).catch(() => {});
    expired++;
  }
  return { expired };
}
