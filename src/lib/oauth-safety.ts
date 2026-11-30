import crypto from "crypto";

/**
 * Shared checks for the OAuth callbacks (ORCID, Blogger).
 *
 * - The state must be present on both sides and equal (timing-safe). A
 *   missing state is a failure, never a pass.
 * - Simulated ("sandbox") flows exist for local development only. On a
 *   production build they are refused outright, whatever the URL says.
 */
export function stateMatches(state: string | null | undefined, expected: string | null | undefined): boolean {
  if (!state || !expected || state.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(state), Buffer.from(expected));
}

export function simulationAllowed(env: Record<string, string | undefined> = process.env): boolean {
  return env.NODE_ENV !== "production" && env.VERCEL_ENV !== "production" && env.VERCEL_ENV !== "preview";
}

/**
 * The free ORCID Public API only grants /authenticate. The member-only scopes
 * (reading limited data, writing works back) are requested only when
 * ORCID_MEMBER_API=1, i.e. when the organisation is an ORCID member.
 */
export function orcidScope(env: Record<string, string | undefined> = process.env): string {
  return env.ORCID_MEMBER_API === "1" ? "/authenticate /read-limited /activities/update" : "/authenticate";
}
