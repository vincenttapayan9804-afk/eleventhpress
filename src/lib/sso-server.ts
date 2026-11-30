import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { SAML, ValidateInResponseTo, type CacheProvider } from "@node-saml/node-saml";
import * as oidc from "openid-client";
import { db } from "@/lib/db";
import { hashPassword, signToken } from "@/lib/auth";
import { decryptField } from "@/lib/field-encryption";
import { startSession } from "@/lib/user-sessions";
import { noteSignIn } from "@/lib/account-emails";
import { extractRequestIp } from "@/lib/institutions";
import { isLocked } from "@/lib/account-lockout";
import { APP_BASE_URL } from "@/lib/site";
import { decideLink, saveSsoRequest, takeSsoRequest, SSO_REQUEST_TTL_MS, type SsoAssertion } from "@/lib/sso";

export type Provider = NonNullable<Awaited<ReturnType<typeof db.identityProvider.findUnique>>>;

/** The site's own address for callbacks (the request's origin, so tenant domains work). */
export function originOf(req: NextRequest): string {
  return (req.nextUrl.origin || APP_BASE_URL).replace(/\/+$/, "");
}

// ---- SAML -------------------------------------------------------------------

/** node-saml request-id cache in the database, so InResponseTo is checked across serverless instances and each response is accepted once. */
const samlCache: CacheProvider = {
  async saveAsync(key, value) {
    await saveSsoRequest(`saml:${key}`, value);
    return { value, createdAt: Date.now() };
  },
  async getAsync(key) {
    const row = await db.ssoRequest.findUnique({ where: { key: `saml:${key}` } });
    return row && Date.now() - row.createdAt.getTime() <= SSO_REQUEST_TTL_MS ? row.value : null;
  },
  async removeAsync(key) {
    return key ? takeSsoRequest(`saml:${key}`) : null;
  },
  async takeAsync(key: string) {
    return takeSsoRequest(`saml:${key}`);
  },
} as CacheProvider;

export function samlFor(p: Provider, origin: string): SAML {
  const sp = `${origin}/api/auth/sso/saml/metadata/${p.id}`;
  return new SAML({
    callbackUrl: `${origin}/api/auth/sso/saml/acs/${p.id}`,
    entryPoint: p.samlEntryPoint ?? undefined,
    issuer: sp,
    audience: sp,
    idpIssuer: p.samlIdpIssuer ?? undefined,
    idpCert: p.samlIdpCert ?? "",
    wantAssertionsSigned: true,
    wantAuthnResponseSigned: false,
    validateInResponseTo: ValidateInResponseTo.always,
    requestIdExpirationPeriodMs: SSO_REQUEST_TTL_MS,
    cacheProvider: samlCache,
    acceptedClockSkewMs: 60_000,
    identifierFormat: "urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress",
    disableRequestedAuthnContext: true,
  });
}

/** Email and name from the common attribute names (Entra ID, Okta, Google, Shibboleth). */
export function samlAssertion(profile: Record<string, unknown>): SsoAssertion {
  const get = (...keys: string[]) => {
    for (const k of keys) {
      const v = profile[k];
      if (typeof v === "string" && v.trim()) return v.trim();
      if (Array.isArray(v) && typeof v[0] === "string") return v[0].trim();
    }
    return "";
  };
  const email = get("email", "mail", "urn:oid:0.9.2342.19200300.100.1.3", "http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress", "http://schemas.xmlsoap.org/ws/2005/05/identity/claims/upn") || (String(profile.nameID ?? "").includes("@") ? String(profile.nameID) : "");
  const given = get("givenName", "urn:oid:2.5.4.42", "http://schemas.xmlsoap.org/ws/2005/05/identity/claims/givenname");
  const sur = get("sn", "surname", "urn:oid:2.5.4.4", "http://schemas.xmlsoap.org/ws/2005/05/identity/claims/surname");
  const name = get("displayName", "urn:oid:2.16.840.1.113730.3.1.241", "http://schemas.microsoft.com/identity/claims/displayname", "name") || [given, sur].filter(Boolean).join(" ");
  return { subject: String(profile.nameID ?? ""), email: email.toLowerCase(), name, emailVerified: true };
}

// ---- OIDC -------------------------------------------------------------------

const oidcConfigs = new Map<string, { at: number; config: oidc.Configuration }>();

export async function oidcConfigFor(p: Provider): Promise<oidc.Configuration> {
  const key = `${p.id}:${p.updatedAt.getTime()}`;
  const hit = oidcConfigs.get(key);
  if (hit && Date.now() - hit.at < 3_600_000) return hit.config;
  // Test-only: lets a local mock provider on http:// be used. Never active in production builds.
  const insecureTest = process.env.NODE_ENV !== "production" && process.env.SSO_ALLOW_INSECURE_TEST === "1";
  const config = await oidc.discovery(new URL(p.issuer!), p.clientId!, p.clientSecretEnc ? decryptField(p.clientSecretEnc) : undefined, undefined, insecureTest ? { execute: [oidc.allowInsecureRequests] } : undefined);
  oidcConfigs.set(key, { at: Date.now(), config });
  return config;
}

export async function oidcStart(p: Provider, origin: string): Promise<string> {
  const config = await oidcConfigFor(p);
  const verifier = oidc.randomPKCECodeVerifier();
  const state = oidc.randomState();
  const nonce = oidc.randomNonce();
  await saveSsoRequest(`oidc:${state}`, JSON.stringify({ providerId: p.id, verifier, nonce }));
  return oidc
    .buildAuthorizationUrl(config, {
      redirect_uri: `${origin}/api/auth/sso/oidc/callback/${p.id}`,
      scope: "openid email profile",
      code_challenge: await oidc.calculatePKCECodeChallenge(verifier),
      code_challenge_method: "S256",
      state,
      nonce,
    })
    .toString();
}

export async function oidcFinish(p: Provider, req: NextRequest, origin: string): Promise<SsoAssertion> {
  const state = req.nextUrl.searchParams.get("state") ?? "";
  const saved = state ? await takeSsoRequest(`oidc:${state}`) : null;
  if (!saved) throw new Error("This sign-in link has expired. Please start again.");
  const { providerId, verifier, nonce } = JSON.parse(saved) as { providerId: string; verifier: string; nonce: string };
  if (providerId !== p.id) throw new Error("This sign-in doesn't match the institution.");
  const config = await oidcConfigFor(p);
  const current = new URL(`${origin}/api/auth/sso/oidc/callback/${p.id}${req.nextUrl.search}`);
  const tokens = await oidc.authorizationCodeGrant(config, current, { pkceCodeVerifier: verifier, expectedState: state, expectedNonce: nonce, idTokenExpected: true });
  const c = tokens.claims();
  if (!c) throw new Error("The institution did not send an identity.");
  return {
    subject: String(c.sub ?? ""),
    email: String(c.email ?? "").toLowerCase(),
    name: String(c.name ?? [c.given_name, c.family_name].filter(Boolean).join(" ")),
    emailVerified: c.email_verified === true,
  };
}

// ---- finishing a sign-in ----------------------------------------------------

export function ssoError(req: NextRequest, message: string): NextResponse {
  const url = new URL("/", req.url);
  url.searchParams.set("view", "login");
  url.searchParams.set("sso_error", message.slice(0, 200));
  return NextResponse.redirect(url, 303);
}

/** Applies the account rules, then signs the person in. */
export async function completeSsoSignIn(req: NextRequest, p: Provider, a: SsoAssertion): Promise<NextResponse> {
  const linkedRow = a.subject ? await db.externalIdentity.findUnique({ where: { providerId_subject: { providerId: p.id, subject: a.subject } } }) : null;
  const linked = linkedRow ? await db.user.findUnique({ where: { id: linkedRow.userId }, select: { id: true, tenantId: true, role: true } }) : null;
  const byEmail = a.email ? await db.user.findFirst({ where: { email: { equals: a.email, mode: "insensitive" } }, select: { id: true, tenantId: true, role: true } }) : null;
  const decision = decideLink(p, a, linked, byEmail);

  let userId: string;
  if (decision.action === "refuse") {
    await db.auditLog.create({ data: { userId: null, tenantId: p.tenantId, action: "SSO_SIGN_IN_REFUSED", entityType: "SSO", entityId: p.id, metadata: JSON.stringify({ reason: decision.reason, domain: a.email.split("@")[1] ?? null }) } });
    return ssoError(req, decision.reason);
  } else if (decision.action === "create") {
    const user = await db.user.create({
      data: { email: a.email, fullName: a.name || a.email.split("@")[0], passwordHash: hashPassword(crypto.randomBytes(32).toString("hex")), role: p.defaultRole, tenantId: p.tenantId, emailVerifiedAt: new Date() },
    });
    userId = user.id;
    await db.externalIdentity.create({ data: { providerId: p.id, subject: a.subject, userId } });
    await db.auditLog.create({ data: { userId, tenantId: p.tenantId, action: "SSO_ACCOUNT_CREATED", entityType: "USER", entityId: userId, metadata: JSON.stringify({ providerId: p.id, type: p.type }) } });
  } else {
    userId = decision.userId;
    if (decision.action === "link") {
      await db.externalIdentity.create({ data: { providerId: p.id, subject: a.subject, userId } });
      await db.auditLog.create({ data: { userId, tenantId: p.tenantId, action: "SSO_ACCOUNT_LINKED", entityType: "USER", entityId: userId, metadata: JSON.stringify({ providerId: p.id, type: p.type }) } });
    }
  }

  const user = await db.user.findUnique({ where: { id: userId } });
  if (!user) return ssoError(req, "Account not found");
  if (isLocked(user.lockedUntil)) return ssoError(req, "This account is locked. Try again later or contact your administrator.");
  await db.externalIdentity.update({ where: { providerId_subject: { providerId: p.id, subject: a.subject } }, data: { lastLoginAt: new Date() } }).catch(() => {});
  if (!user.emailVerifiedAt) await db.user.update({ where: { id: user.id }, data: { emailVerifiedAt: new Date() } });

  const token = signToken({ userId: user.id, email: user.email, role: user.role, fullName: user.fullName, ...(user.tenantId ? { tenantId: user.tenantId } : {}) });
  const res = NextResponse.redirect(new URL("/?view=dashboard", req.url), 303);
  await startSession(req, res, token);
  await noteSignIn(req, res, user, { ip: extractRequestIp(req.headers), userAgent: req.headers.get("user-agent") ?? "" });
  await db.auditLog.create({ data: { userId: user.id, tenantId: p.tenantId, action: "SSO_SIGN_IN", entityType: "USER", entityId: user.id, metadata: JSON.stringify({ providerId: p.id, type: p.type }) } });
  return res;
}
