import { describe, expect, test } from "bun:test";
import { POLICY_DRAFTS } from "./compliance-policy-drafts";
import { POLICY_PUBLIC_SUMMARIES } from "./policy-public-summaries";
import { publicRegister } from "./compliance";

// Words that would reveal how our defences are built, or that promise something not yet true.
const FORBIDDEN = [
  /bcrypt|argon|scrypt|aes|gcm|sha-?\d|totp|webauthn|passkey|jwt|json web/i,
  /semgrep|gitleaks|dependabot|virustotal|sentry|upstash|vercel|neon|postgres|resend|openrouter|anthropic|claude|crossref/i,
  /super_admin|super administrator|tenant administrator|associate editor/i,
  /\b\d+\s*(minutes?|hours?|days?|attempts?|characters?|failed)\b/i,
  /target|being built|not yet|known (limit|gap)|rolling out|20(26|27)/i,
  /docs\/|\.json|\/api\/|runbook|environment variable|\[confirm/i,
];

describe("public policy summaries", () => {
  test("every policy has a summary and no summary is orphaned", () => {
    expect(Object.keys(POLICY_PUBLIC_SUMMARIES).sort()).toEqual(POLICY_DRAFTS.map((p) => p.slug).sort());
  });
  test("no summary contains sensitive detail or a promise about something unbuilt", () => {
    for (const [slug, s] of Object.entries(POLICY_PUBLIC_SUMMARIES)) {
      const text = [s.benefit, s.covers, ...s.commitments].join(" ");
      for (const re of FORBIDDEN) expect({ slug, hit: text.match(re)?.[0] ?? null }).toEqual({ slug, hit: null });
    }
  });
  test("summaries stay short", () => {
    for (const s of Object.values(POLICY_PUBLIC_SUMMARIES)) {
      expect(s.covers.length).toBeLessThan(200);
      expect(s.benefit.length).toBeLessThan(170);
      expect(s.commitments.length).toBeLessThanOrEqual(4);
      for (const c of s.commitments) expect(c.length).toBeLessThan(170);
    }
  });
  test("the public register returns the summary, never the policy text", () => {
    const d = new Date("2026-11-28T00:00:00Z");
    const rows = publicRegister([{ slug: "device-security", title: "Device Security Policy", category: "DEVICES", version: 1, status: "ADOPTED", isPublic: true, adoptedAt: d, lastReviewedAt: d, nextReviewDue: new Date("2027-11-28T00:00:00Z"), body: "SECRET BODY" } as never], d);
    expect(rows[0].summary?.covers).toContain("device");
    expect(JSON.stringify(rows)).not.toContain("SECRET BODY");
  });
});
