import crypto from "crypto";

/**
 * Institutional sign-on (OIDC and SAML) and its account rules.
 *
 * Who may be signed in by an institution's identity provider:
 *  - an account already linked to this provider and subject, or
 *  - an existing account of the SAME institution whose email domain the
 *    provider vouches for (it is then linked), or
 *  - a new account, created in that institution, when auto-create is on.
 * Never: a platform super administrator, an account of another institution,
 * or an address at a domain the provider does not list. This keeps one
 * institution's provider from ever reaching accounts it does not own.
 */

export const SSO_TYPES = ["OIDC", "SAML"] as const;
export type SsoType = (typeof SSO_TYPES)[number];
export const SSO_CREATE_ROLES = ["READER", "AUTHOR", "REVIEWER"] as const;

export function domainOf(email: string): string {
  const at = email.lastIndexOf("@");
  return at < 0 ? "" : email.slice(at + 1).trim().toLowerCase();
}

/** "uni.edu, Faculty.uni.edu" → ["uni.edu", "faculty.uni.edu"]; drops anything that is not a domain. */
export function cleanDomains(input: string): string[] {
  return [...new Set(input.split(/[\s,;]+/).map((d) => d.trim().toLowerCase().replace(/^@/, "")).filter((d) => /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(d)))];
}

export function domainAllowed(emailDomains: string, email: string): boolean {
  const d = domainOf(email);
  return !!d && emailDomains.split(/\s+/).includes(d);
}

export interface SsoAssertion {
  subject: string;
  email: string;
  name: string;
  /** OIDC email_verified. SAML assertions are signed by the institution, so they count as verified. */
  emailVerified: boolean;
}

export interface ProviderRules {
  id: string;
  tenantId: string;
  emailDomains: string;
  autoCreate: boolean;
  defaultRole: string;
}

export interface CandidateUser {
  id: string;
  tenantId: string | null;
  role: string;
}

export type LinkDecision =
  | { action: "use"; userId: string }
  | { action: "link"; userId: string }
  | { action: "create" }
  | { action: "refuse"; reason: string };

/** Pure decision for a sign-in. `linked` = the account already linked to (provider, subject); `byEmail` = an account with the asserted email. */
export function decideLink(p: ProviderRules, a: SsoAssertion, linked: CandidateUser | null, byEmail: CandidateUser | null): LinkDecision {
  if (!a.subject) return { action: "refuse", reason: "The sign-in did not identify the person" };
  if (linked) {
    if (linked.role === "SUPER_ADMIN" || linked.tenantId !== p.tenantId) return { action: "refuse", reason: "This account can't use this institution's sign-in" };
    return { action: "use", userId: linked.id };
  }
  if (!a.email || !domainAllowed(p.emailDomains, a.email)) return { action: "refuse", reason: "Your email address isn't at one of this institution's domains" };
  if (!a.emailVerified) return { action: "refuse", reason: "Your institution hasn't confirmed your email address" };
  if (byEmail) {
    if (byEmail.role === "SUPER_ADMIN" || byEmail.tenantId !== p.tenantId) return { action: "refuse", reason: "An account with this email belongs elsewhere. Sign in with your password instead." };
    return { action: "link", userId: byEmail.id };
  }
  if (!p.autoCreate) return { action: "refuse", reason: "There is no account for you yet. Ask your institution's administrator to add you." };
  return { action: "create" };
}

/** True when password sign-in must be refused for this account (institution enforces sign-on). Administrators keep their password as a way back in. */
export function passwordBlocked(user: { role: string; tenantId: string | null; email: string }, provider: { tenantId: string; enabled: boolean; enforce: boolean; emailDomains: string } | null): boolean {
  if (!provider || !provider.enabled || !provider.enforce) return false;
  if (user.role === "SUPER_ADMIN" || user.role === "TENANT_ADMIN") return false;
  return user.tenantId === provider.tenantId && domainAllowed(provider.emailDomains, user.email);
}

/** Issuer / entry-point URLs must be public https addresses. */
export function ssoUrlProblem(raw: string | null | undefined, label: string): string | null {
  if (!raw) return `Enter the ${label}`;
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return `The ${label} must be a full https:// address`;
  }
  if (u.protocol !== "https:") return `The ${label} must start with https://`;
  const host = u.hostname.toLowerCase();
  if (/^[\d.]+$/.test(host) || host.includes(":") || host === "localhost" || host.endsWith(".local") || host.endsWith(".internal") || !host.includes(".")) {
    return `The ${label} must be on the public internet`;
  }
  return null;
}

/** A PEM or bare base64 certificate, normalised to bare base64 (what node-saml accepts). */
export function cleanCert(input: string): string | null {
  const b64 = input.replace(/-----(BEGIN|END) CERTIFICATE-----/g, "").replace(/\s+/g, "");
  if (b64.length < 200 || !/^[A-Za-z0-9+/]+=*$/.test(b64)) return null;
  try {
    new crypto.X509Certificate(Buffer.from(b64, "base64"));
    return b64;
  } catch {
    return null;
  }
}

// ---- SCIM tokens ----------------------------------------------------------

export function generateScimToken(): { token: string; prefix: string; hash: string } {
  const prefix = crypto.randomBytes(5).toString("hex");
  const token = `scim_${prefix}_${crypto.randomBytes(32).toString("base64url")}`;
  return { token, prefix, hash: crypto.createHash("sha256").update(token).digest("hex") };
}

export function parseScimToken(header: string | null): { token: string; prefix: string } | null {
  const m = /^Bearer\s+(scim_([a-f0-9]{10})_[A-Za-z0-9_-]{43})$/i.exec(header?.trim() ?? "");
  return m ? { token: m[1], prefix: m[2] } : null;
}

export function scimTokenMatches(hash: string | null, token: string): boolean {
  if (!hash) return false;
  const a = Buffer.from(hash, "hex");
  const b = crypto.createHash("sha256").update(token).digest();
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// ---- one-time sign-in state (database-backed, works across serverless instances) ----

export const SSO_REQUEST_TTL_MS = 10 * 60_000;

export async function saveSsoRequest(key: string, value: string): Promise<void> {
  const { db } = await import("./db");
  await db.ssoRequest.create({ data: { key, value } });
  // Housekeeping: drop anything older than an hour.
  await db.ssoRequest.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 3_600_000) } } }).catch(() => {});
}

/** Reads and deletes in one step, so a value can be used once. Null when missing or expired. */
export async function takeSsoRequest(key: string): Promise<string | null> {
  const { db } = await import("./db");
  try {
    const row = await db.ssoRequest.delete({ where: { key } });
    return Date.now() - row.createdAt.getTime() <= SSO_REQUEST_TTL_MS ? row.value : null;
  } catch {
    return null;
  }
}
