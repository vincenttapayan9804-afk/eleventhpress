import crypto from "crypto";

/**
 * Per-tenant API keys for /api/v1.
 *
 * Format: ep_<prefix>_<secret>. The prefix (10 characters) is stored in the
 * clear so a key can be recognised in lists; the whole key is stored only as a
 * SHA-256 hash. Keys carry 32 random bytes, so a fast hash is enough: there is
 * nothing to guess. The full key is shown once, when it is created.
 */
export const API_SCOPES = ["articles:read", "audit:read"] as const;
export type ApiScope = (typeof API_SCOPES)[number];

export const SCOPE_LABELS: Record<ApiScope, string> = {
  "articles:read": "Read your manuscripts and articles (titles, status, dates, DOIs)",
  "audit:read": "Read your audit log",
};

const KEY_RE = /^ep_([a-z0-9]{10})_([A-Za-z0-9_-]{43})$/;

export function hashApiKey(key: string): string {
  return crypto.createHash("sha256").update(key).digest("hex");
}

export function generateApiKey(): { key: string; prefix: string; hash: string } {
  const prefix = crypto.randomBytes(8).toString("hex").slice(0, 10);
  const secret = crypto.randomBytes(32).toString("base64url");
  const key = `ep_${prefix}_${secret}`;
  return { key, prefix, hash: hashApiKey(key) };
}

export function parseApiKey(value: string | null | undefined): { key: string; prefix: string } | null {
  const v = (value ?? "").trim();
  const m = KEY_RE.exec(v);
  return m ? { key: v, prefix: m[1] } : null;
}

/** The key from "Authorization: Bearer ep_…" (or the X-API-Key header). Never from the URL, where it would end up in logs. */
export function apiKeyFromHeaders(headers: Headers): string | null {
  const auth = headers.get("authorization") ?? "";
  const m = /^Bearer\s+(.+)$/i.exec(auth);
  return (m?.[1] ?? headers.get("x-api-key") ?? "").trim() || null;
}

export function cleanScopes(input: unknown): ApiScope[] {
  const list = Array.isArray(input) ? input : typeof input === "string" ? input.split(/\s+/) : [];
  return API_SCOPES.filter((s) => list.includes(s));
}

export function hasScope(scopes: string, needed: ApiScope): boolean {
  return scopes.split(/\s+/).includes(needed);
}

export interface StoredKey {
  id: string;
  tenantId: string;
  keyHash: string;
  scopes: string;
  expiresAt: Date | null;
  revokedAt: Date | null;
}

/** Pure check of a presented key against the stored row. */
export function checkKey(row: StoredKey | null, presented: string, needed: ApiScope | null, now: Date): { ok: true } | { ok: false; status: 401 | 403; error: string } {
  if (!row) return { ok: false, status: 401, error: "Unknown API key" };
  const a = Buffer.from(row.keyHash, "hex");
  const b = Buffer.from(hashApiKey(presented), "hex");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return { ok: false, status: 401, error: "Unknown API key" };
  if (row.revokedAt) return { ok: false, status: 401, error: "This API key has been revoked" };
  if (row.expiresAt && row.expiresAt <= now) return { ok: false, status: 401, error: "This API key has expired" };
  if (needed && !hasScope(row.scopes, needed)) return { ok: false, status: 403, error: `This API key does not have the ${needed} scope` };
  return { ok: true };
}

/** Authenticates a request to /api/v1 (needed = null: any valid key). Records when the key was last used (at most once a minute). */
export async function authenticateApiKey(headers: Headers, needed: ApiScope | null): Promise<{ ok: true; tenantId: string; keyId: string } | { ok: false; status: 401 | 403; error: string }> {
  const parsed = parseApiKey(apiKeyFromHeaders(headers));
  if (!parsed) return { ok: false, status: 401, error: "Send your API key as: Authorization: Bearer ep_…" };
  const { db } = await import("./db");
  const row = await db.apiKey.findUnique({ where: { prefix: parsed.prefix } });
  const now = new Date();
  const result = checkKey(row, parsed.key, needed, now);
  if (!result.ok) return result;
  if (!row!.lastUsedAt || now.getTime() - row!.lastUsedAt.getTime() > 60_000) {
    await db.apiKey.update({ where: { id: row!.id }, data: { lastUsedAt: now } }).catch(() => {});
  }
  return { ok: true, tenantId: row!.tenantId, keyId: row!.id };
}
