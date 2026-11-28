/**
 * Re-encrypts stored account tokens with the current field key (Phase 4).
 *
 * After FIELD_ENCRYPTION_KEY is changed (with the old key kept in
 * FIELD_ENCRYPTION_KEY_PREVIOUS), this finds every stored token that is
 * still plaintext or sealed with an older key and seals it again with the
 * current key. People do not have to reconnect their accounts. A value that
 * no key can open is left untouched and counted, never overwritten.
 */
import { db } from "@/lib/db";
import { ENCRYPTED_USER_FIELDS, decryptField, needsReencryption } from "@/lib/field-encryption";

type Row = { id: string } & Record<(typeof ENCRYPTED_USER_FIELDS)[number], string | null>;

/** Pure: decide what to rewrite for one row. Returns the plaintext to write back, and the fields no key can open. */
export function planRowReencryption(row: Row): { update: Record<string, string>; unreadable: string[] } {
  const update: Record<string, string> = {};
  const unreadable: string[] = [];
  for (const f of ENCRYPTED_USER_FIELDS) {
    const v = row[f];
    if (typeof v !== "string" || v === "" || !needsReencryption(v)) continue;
    try {
      update[f] = decryptField(v);
    } catch {
      unreadable.push(f);
    }
  }
  return { update, unreadable };
}

/** Run from /api/cron/sweep-all. Does nothing when every stored token is already on the current key. */
export async function reencryptStoredTokens(): Promise<{ checked: number; reencrypted: number; unreadable: number }> {
  const rows = await db.$queryRaw<Row[]>`
    SELECT "id", "orcidAccessToken", "orcidRefreshToken", "bloggerAccessToken", "bloggerRefreshToken"
    FROM "User"
    WHERE "orcidAccessToken" IS NOT NULL OR "orcidRefreshToken" IS NOT NULL
       OR "bloggerAccessToken" IS NOT NULL OR "bloggerRefreshToken" IS NOT NULL
    LIMIT 5000`;
  let reencrypted = 0;
  let unreadable = 0;
  for (const row of rows) {
    const plan = planRowReencryption(row);
    unreadable += plan.unreadable.length;
    if (Object.keys(plan.update).length === 0) continue;
    // The database client seals these with the current key as it writes them.
    await db.user.update({ where: { id: row.id }, data: plan.update });
    reencrypted += Object.keys(plan.update).length;
  }
  if (reencrypted > 0 || unreadable > 0) {
    await db.auditLog.create({
      data: { userId: null, action: "FIELD_KEYS_REENCRYPTED", entityType: "COMPLIANCE", entityId: "field-key", metadata: JSON.stringify({ reencrypted, unreadable }) },
    });
  }
  return { checked: rows.length, reencrypted, unreadable };
}
