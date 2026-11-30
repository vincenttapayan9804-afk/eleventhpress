import { describe, expect, test } from "bun:test";
import { HISTORY_DAYS, pct, summarize, type Sample } from "./status-history";
import { dailyRunState, publicView, type ComponentStatus } from "./system-status";

const now = new Date("2026-11-30T12:30:00Z");
const comps = [
  { key: "database", name: "Database" },
  { key: "email", name: "Email delivery" },
];
const at = (iso: string, states: Record<string, string>, dbMs: number | null = 20, overall = "operational"): Sample => ({ checkedAt: new Date(iso), states, dbMs, overall });

describe("summarize", () => {
  test("a day with no check is no data, never up or down", () => {
    const h = summarize([], comps, now);
    expect(h.days).toHaveLength(HISTORY_DAYS);
    expect(h.days.at(-1)).toBe("2026-11-30");
    expect(h.rows[0].cells.every((c) => c.uptime === null && c.checks === 0)).toBe(true);
    expect(h.rows[0].uptime).toBeNull();
    expect(h.overallUptime).toBeNull();
    expect(h.totalChecks).toBe(0);
  });

  test("uptime counts every state except down as up", () => {
    const h = summarize(
      [
        at("2026-11-30T01:00:00Z", { database: "operational", email: "limited" }),
        at("2026-11-30T02:00:00Z", { database: "degraded", email: "limited" }),
        at("2026-11-30T03:00:00Z", { database: "down", email: "limited" }, null, "down"),
        at("2026-11-30T04:00:00Z", { database: "operational", email: "limited" }),
      ],
      comps,
      now
    );
    const today = h.rows[0].cells.at(-1)!;
    expect(today.uptime).toBe(75);
    expect(today.checks).toBe(4);
    expect(today.worst).toBe("down");
    expect(h.rows[1].cells.at(-1)!.uptime).toBe(100);
    expect(h.overallUptime).toBe(75);
  });

  test("a day with an outage never rounds up to 100%", () => {
    expect(pct(9999, 10000)).toBe(99.9);
    expect(pct(10, 10)).toBe(100);
  });

  test("ignores samples older than the window and rows it doesn't know", () => {
    const h = summarize([at("2026-09-01T00:00:00Z", { database: "down" }), at("2026-11-29T05:00:00Z", { secret: "down", database: "operational" })], comps, now);
    expect(h.totalChecks).toBe(1);
    expect(h.rows.map((r) => r.key)).toEqual(["database", "email"]);
  });

  test("hourly response times cover the last 24 hours", () => {
    const h = summarize([at("2026-11-30T12:05:00Z", {}, 10), at("2026-11-30T12:20:00Z", {}, 30), at("2026-11-30T11:10:00Z", {}, null)], comps, now);
    expect(h.hours).toHaveLength(24);
    expect(h.hours.at(-1)).toEqual({ hour: "12:00", avgMs: 20, maxMs: 30, checks: 2 });
    expect(h.hours.at(-2)!.avgMs).toBeNull();
  });
});

describe("daily maintenance state", () => {
  test("never run, on time, late", () => {
    expect(dailyRunState(null, now).state).toBe("limited");
    expect(dailyRunState(new Date("2026-11-30T05:00:00Z"), now).state).toBe("operational");
    expect(dailyRunState(new Date("2026-11-28T05:00:00Z"), now).state).toBe("degraded");
  });
});

describe("public view of the new rows", () => {
  test("internal rows are hidden and limited rows get a neutral note", () => {
    const components: ComponentStatus[] = [
      { key: "storage", name: "File storage", state: "limited", detail: "Cloud file storage isn't configured" },
      { key: "ai", name: "AI-assisted features", state: "limited", detail: "No AI provider is configured" },
      { key: "malware", name: "Malware scanning", state: "limited", detail: "Scanning key isn't set", internal: true },
      { key: "integrity", name: "Similarity checks", state: "operational", detail: "iThenticate is connected", internal: true },
    ];
    const v = publicView({ components });
    expect(v.components.map((c) => c.key)).toEqual(["storage", "ai"]);
    const text = v.components.map((c) => c.detail).join(" ");
    expect(text).not.toMatch(/configured|key|iThenticate|internal/i);
  });
});

describe("everything a visitor sees is safe", () => {
  test("public status shows no internal rows, no per-feature timings and no configuration words", () => {
    const components: ComponentStatus[] = [
      { key: "database", name: "Database", state: "operational", detail: "Responding in 9 ms", ms: 9 },
      { key: "accounts", name: "Sign-in and accounts", state: "operational", detail: "Accounts can sign in", ms: 7 },
      { key: "email", name: "Email delivery", state: "limited", detail: "Email sending isn't configured" },
      { key: "payments", name: "Payments", state: "limited", detail: "Running in test mode", internal: true },
      { key: "security", name: "Sign-in protection", state: "limited", detail: "Rate limiting isn't configured", internal: true },
      { key: "jobs", name: "Scheduled jobs", state: "operational", detail: "Daily maintenance ran in the last day", internal: true },
    ];
    const v = publicView({ overall: "operational" as const, checkedAt: "", components });
    expect(v.components.map((c) => c.key)).toEqual(["database", "accounts", "email"]);
    expect(v.components.find((c) => c.key === "accounts")).not.toHaveProperty("ms");
    expect(v.components.find((c) => c.key === "database")?.ms).toBe(9);
    const visible = v.components.map((c) => `${c.name} ${c.detail}`).join(" ");
    expect(visible).not.toMatch(/configured|test mode|rate limit|key|token|secret|provider|stripe|paypal|resend|vercel|neon|upstash|virustotal|ithenticate|openrouter|anthropic|cron/i);
  });
});
