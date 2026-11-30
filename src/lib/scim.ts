import { NextResponse } from "next/server";

/** SCIM 2.0 helpers (pure). Deactivated = locked far into the future, so every sign-in path refuses it. */
export const DEACTIVATED_UNTIL = new Date("9999-12-31T00:00:00Z");
export const SCIM_LIST = { schemas: ["urn:ietf:params:scim:api:messages:2.0:ListResponse"] };

export function scimError(status: number, detail: string, scimType?: string): NextResponse {
  return NextResponse.json({ schemas: ["urn:ietf:params:scim:api:messages:2.0:Error"], status: String(status), detail, ...(scimType ? { scimType } : {}) }, { status, headers: { "content-type": "application/scim+json" } });
}

export function isDeactivated(lockedUntil: Date | null): boolean {
  return !!lockedUntil && lockedUntil.getTime() >= DEACTIVATED_UNTIL.getTime() - 86_400_000;
}

export function scimUser(u: { id: string; email: string; fullName: string; createdAt: Date; updatedAt?: Date; lockedUntil: Date | null }, externalId: string | null, base: string) {
  const parts = u.fullName.trim().split(/\s+/);
  return {
    schemas: ["urn:ietf:params:scim:schemas:core:2.0:User"],
    id: u.id,
    ...(externalId ? { externalId } : {}),
    userName: u.email,
    name: { formatted: u.fullName, givenName: parts.slice(0, -1).join(" ") || parts[0], familyName: parts.length > 1 ? parts[parts.length - 1] : "" },
    displayName: u.fullName,
    emails: [{ value: u.email, type: "work", primary: true }],
    active: !isDeactivated(u.lockedUntil),
    meta: { resourceType: "User", created: u.createdAt.toISOString(), ...(u.updatedAt ? { lastModified: u.updatedAt.toISOString() } : {}), location: `${base}/Users/${u.id}` },
  };
}

const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/;

function nameFrom(body: Record<string, any>): string {
  const n = body.name ?? {};
  return String(body.displayName || n.formatted || [n.givenName, n.familyName].filter(Boolean).join(" ") || "").trim().slice(0, 200);
}

function emailFrom(body: Record<string, any>): string {
  const primary = Array.isArray(body.emails) ? (body.emails.find((e: any) => e?.primary) ?? body.emails[0]) : null;
  return String(body.userName || primary?.value || "").trim().toLowerCase();
}

/** POST / PUT body → the fields we keep. */
export function parseScimUserBody(body: unknown): { email: string; name: string; active: boolean; externalId: string | null } | { error: string } {
  if (!body || typeof body !== "object") return { error: "Send a SCIM User object" };
  const b = body as Record<string, any>;
  const email = emailFrom(b);
  if (!EMAIL_RE.test(email)) return { error: "userName must be the person's email address" };
  const name = nameFrom(b) || email.split("@")[0];
  const externalId = typeof b.externalId === "string" && b.externalId.trim() ? b.externalId.trim().slice(0, 300) : null;
  return { email, name, active: b.active !== false, externalId };
}

/** PATCH Operations → the fields that change. Supports the forms Entra ID and Okta send. */
export function applyScimPatch(body: unknown): { email?: string; name?: string; active?: boolean; externalId?: string } | { error: string } {
  const ops = (body as { Operations?: unknown })?.Operations;
  if (!Array.isArray(ops) || !ops.length) return { error: "Send PatchOp Operations" };
  const out: { email?: string; name?: string; active?: boolean; externalId?: string } = {};
  const bool = (v: unknown) => (typeof v === "string" ? v.toLowerCase() === "true" : v === true);
  for (const op of ops as Record<string, any>[]) {
    const kind = String(op.op ?? "").toLowerCase();
    if (!["add", "replace", "remove"].includes(kind)) return { error: `Unsupported op ${op.op}` };
    if (kind === "remove") continue;
    const path = typeof op.path === "string" ? op.path : "";
    const v = op.value;
    const apply = (key: string, value: unknown) => {
      const k = key.toLowerCase();
      if (k === "active") out.active = bool(value);
      else if (k === "username" || k === 'emails[type eq "work"].value' || k === "emails") {
        const e = Array.isArray(value) ? String(value[0]?.value ?? "") : String(value ?? "");
        if (e) out.email = e.trim().toLowerCase();
      } else if (k === "displayname" || k === "name.formatted") out.name = String(value ?? "").trim().slice(0, 200);
      else if (k === "externalid") out.externalId = String(value ?? "").trim().slice(0, 300);
    };
    if (path) apply(path, v);
    else if (v && typeof v === "object") for (const [k, val] of Object.entries(v)) apply(k, val);
  }
  if (out.email && !EMAIL_RE.test(out.email)) return { error: "userName must be an email address" };
  return out;
}
