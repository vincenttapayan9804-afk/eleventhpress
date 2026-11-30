import { NextRequest, NextResponse } from "next/server";
import { CSRF_COOKIE_NAME, CSRF_HEADER_NAME, generateCsrfToken } from "@/lib/csrf";
import { isRevokedFast, sidOfToken } from "@/lib/session-revocation";
import { PORTAL_COOKIE_NAME, sessionCookieNameFor } from "@/lib/session-cookie";

/**
 * Single Proxy entry point for this app (Next.js only supports one; this
 * file was renamed from middleware.ts to proxy.ts — Next.js 16 deprecated
 * the `middleware` file convention in favor of `proxy`, same runtime API,
 * see node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/proxy.md).
 * It must live under src/ in this project (co-located with src/app), not
 * at the repo root — confirmed empirically: a root-level proxy.ts/
 * middleware.ts silently never ran (no compile log line, no effect on any
 * response) even though the exact same file worked immediately once moved
 * here.
 *
 * A nonce-based, no-'unsafe-inline' CSP (script-src 'nonce-…'
 * 'strict-dynamic') was attempted here and reverted — Next.js's own docs
 * confirm nonces require every page to be dynamically rendered (a nonce
 * baked into a statically-generated page at build time can never match
 * the fresh nonce generated for the actual request), and this app relies
 * on static generation for its home/marketing pages. Verified this failure
 * for real against a production standalone build (not just `next dev`,
 * which misleadingly worked fine) before reverting — see docs/csp.md.
 *
 * Later security-epic phases (Upstash-backed rate limiting on auth
 * endpoints) add their own focused block here rather than inventing a
 * second file.
 */

// Routes that authenticate via something other than the session cookie
// (HMAC/bearer-secret webhook signature, a single-use presign token in the
// URL) and so aren't a CSRF target — a forged cross-site request can't
// produce a valid signature or secret either way, so subjecting them to
// this check would only break legitimate server-to-server callers for no
// security gain. login/register/2fa-challenge are exempt too: none of them
// run with a real session cookie yet — login and register precede having
// one at all, and the 2FA challenge step authenticates via its own
// short-lived pending token (src/lib/auth.ts) rather than the session
// cookie.
const CSRF_EXEMPT_PREFIXES = [
  "/api/webhooks/",
  "/api/billing/webhook/",
  "/api/cron/",
  "/api/storage/upload-local/",
  "/api/auth/login",
  "/api/auth/register",
  "/api/auth/2fa/challenge",
  // Passkey sign-in, like password sign-in, happens before any session exists.
  "/api/auth/passkeys/login/",
  // One-click unsubscribe from mail clients (RFC 8058): authenticated by
  // the signed token in the URL, never by the session cookie.
  "/api/notifications/unsubscribe",
  // Co-author confirmation from the emailed link: authenticated by its
  // unguessable token, and the co-author may have no account at all.
  "/api/authorship/respond",
  // SAML responses are POSTed by the institution's identity provider
  // (verified by its signature and a one-time request id), and SCIM calls
  // come from the institution's directory with a bearer token, not a cookie.
  "/api/auth/sso/",
  "/api/scim/",
];

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export async function proxy(req: NextRequest) {
  // A session signed out from another device (Profile → Where you're
  // signed in) is refused on every API call when Redis is configured.
  // Each site has its own session cookie (src/lib/session-cookie.ts).
  const sessionCookie = sessionCookieNameFor(req.cookies.get(PORTAL_COOKIE_NAME)?.value);
  const sessionToken = req.cookies.get(sessionCookie)?.value;
  const sid = sessionToken ? sidOfToken(sessionToken) : null;
  if (sid && (await isRevokedFast(sid))) {
    const denied = NextResponse.json({ error: "This session was signed out" }, { status: 401 });
    denied.cookies.set(sessionCookie, "", { path: "/", maxAge: 0, httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" });
    return denied;
  }

  const res = NextResponse.next();

  // Ensure every visitor has a CSRF cookie to double-submit against.
  if (!req.cookies.get(CSRF_COOKIE_NAME)) {
    res.cookies.set(CSRF_COOKIE_NAME, generateCsrfToken(), {
      httpOnly: false,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
  }

  const isMutating = MUTATING_METHODS.has(req.method);
  const isExempt = CSRF_EXEMPT_PREFIXES.some((p) => req.nextUrl.pathname.startsWith(p));
  if (isMutating && !isExempt) {
    const cookieToken = req.cookies.get(CSRF_COOKIE_NAME)?.value;
    const headerToken = req.headers.get(CSRF_HEADER_NAME);
    if (!cookieToken || !headerToken || cookieToken !== headerToken) {
      return NextResponse.json({ error: "CSRF token missing or invalid" }, { status: 403 });
    }
  }

  return res;
}

export const config = {
  matcher: ["/api/:path*"],
};
