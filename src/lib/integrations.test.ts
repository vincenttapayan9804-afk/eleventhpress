import { describe, expect, test } from "bun:test";
import { checkKey, cleanScopes, generateApiKey, hashApiKey, parseApiKey, apiKeyFromHeaders } from "./api-keys";
import { cleanEvents, eventForStatus, isPrivateAddress, retryDelayMs, signatureHeader, verifySignature, webhookUrlProblem, postSigned } from "./webhooks";
import { auditRowsToCsv, csvCell, parseAuditQuery } from "./audit-export";

const now = new Date("2026-12-01T00:00:00Z");

describe("API keys", () => {
  test("a new key parses back and only its hash is needed to check it", () => {
    const { key, prefix, hash } = generateApiKey();
    expect(parseApiKey(key)).toEqual({ key, prefix });
    expect(hash).toBe(hashApiKey(key));
    expect(hash).not.toContain(key.split("_")[2]);
  });
  test("malformed keys are rejected before any lookup", () => {
    expect(parseApiKey("ep_short_x")).toBeNull();
    expect(parseApiKey("")).toBeNull();
    expect(parseApiKey(null)).toBeNull();
  });
  test("keys come from headers, never the URL", () => {
    expect(apiKeyFromHeaders(new Headers({ authorization: "Bearer ep_abc" }))).toBe("ep_abc");
    expect(apiKeyFromHeaders(new Headers({ "x-api-key": "ep_xyz" }))).toBe("ep_xyz");
    expect(apiKeyFromHeaders(new Headers())).toBeNull();
  });
  test("revoked, expired, wrong and under-scoped keys are refused", () => {
    const { key, hash } = generateApiKey();
    const row = { id: "k", tenantId: "t", keyHash: hash, scopes: "articles:read", expiresAt: null, revokedAt: null };
    expect(checkKey(row, key, "articles:read", now)).toEqual({ ok: true });
    expect(checkKey(row, key, null, now)).toEqual({ ok: true });
    expect(checkKey(row, key, "audit:read", now)).toMatchObject({ ok: false, status: 403 });
    expect(checkKey(row, generateApiKey().key, "articles:read", now)).toMatchObject({ ok: false, status: 401 });
    expect(checkKey({ ...row, revokedAt: now }, key, "articles:read", now)).toMatchObject({ ok: false, status: 401 });
    expect(checkKey({ ...row, expiresAt: now }, key, "articles:read", now)).toMatchObject({ ok: false, status: 401 });
    expect(checkKey(null, key, "articles:read", now)).toMatchObject({ ok: false, status: 401 });
  });
  test("unknown scopes are dropped", () => {
    expect(cleanScopes(["articles:read", "admin:all"])).toEqual(["articles:read"]);
  });
});

describe("webhook addresses", () => {
  test("only public https addresses on port 443", () => {
    expect(webhookUrlProblem("https://hooks.example.org/ep")).toBeNull();
    for (const bad of ["http://hooks.example.org/x", "https://localhost/x", "https://127.0.0.1/x", "https://10.0.0.5/x", "https://169.254.169.254/latest", "https://[::1]/x", "https://intranet/x", "https://db.internal/x", "https://a.example.org:8443/x", "https://u:p@a.example.org/x", "not a url", "https://8.8.8.8/x"]) {
      expect(webhookUrlProblem(bad)).not.toBeNull();
    }
  });
  test("private, loopback, link-local and mapped addresses are recognised", () => {
    for (const ip of ["10.1.2.3", "172.20.0.1", "192.168.1.1", "127.0.0.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "::1", "fd00::1", "fe80::1", "::ffff:10.0.0.1", "224.0.0.1"]) expect(isPrivateAddress(ip)).toBe(true);
    for (const ip of ["8.8.8.8", "1.1.1.1", "2606:4700:4700::1111"]) expect(isPrivateAddress(ip)).toBe(false);
  });
  test("a bad address is refused without any network call", async () => {
    expect(await postSigned("https://127.0.0.1/x", "{}", {})).toMatchObject({ ok: false, status: null });
  });
});

describe("webhook signatures", () => {
  test("a receiver can verify, and rejects tampering or old messages", () => {
    const secret = "whsec_test";
    const body = JSON.stringify({ a: 1 });
    const t = 1_800_000_000;
    const header = signatureHeader(secret, body, t);
    expect(header).toMatch(/^t=1800000000,v1=[0-9a-f]{64}$/);
    expect(verifySignature(secret, body, header, t + 10)).toBe(true);
    expect(verifySignature(secret, body + " ", header, t + 10)).toBe(false);
    expect(verifySignature("whsec_other", body, header, t + 10)).toBe(false);
    expect(verifySignature(secret, body, header, t + 1000)).toBe(false);
  });
});

describe("webhook events and retries", () => {
  test("article statuses map to events", () => {
    expect(eventForStatus("PUBLISHED")).toBe("article.published");
    expect(eventForStatus("RETRACTED")).toBe("article.retracted");
    expect(eventForStatus("DRAFT")).toBeNull();
    expect(eventForStatus(undefined)).toBeNull();
  });
  test("the test event cannot be subscribed to, unknown events are dropped", () => {
    expect(cleanEvents(["article.published", "webhook.test", "x.y"])).toEqual(["article.published"]);
  });
  test("retries wait longer each time, up to a day", () => {
    expect(retryDelayMs(1)).toBe(60_000);
    expect(retryDelayMs(2)).toBeGreaterThan(retryDelayMs(1));
    expect(retryDelayMs(50)).toBe(24 * 3_600_000);
  });
});

describe("audit export", () => {
  test("CSV escapes quotes and blocks spreadsheet formulas", () => {
    expect(csvCell('say "hi", ok')).toBe('"say ""hi"", ok"');
    expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvCell("-1")).toBe("'-1");
    expect(csvCell(null)).toBe("");
    const csv = auditRowsToCsv([{ id: "a", createdAt: now, action: "ACCEPT", entityType: "ARTICLE", entityId: "x", articleId: "x", userId: null, metadata: '{"k":1}' }]);
    expect(csv.split("\r\n")[0]).toBe("id,createdAt,action,entityType,entityId,articleId,userId,metadata");
    expect(csv).toContain('2026-12-01T00:00:00.000Z,ACCEPT,ARTICLE,x,x,,"{""k"":1}"');
  });
  test("query dates and action names are checked", () => {
    expect(parseAuditQuery(new URLSearchParams("since=2026-11-01&until=2026-12-01&action=ACCEPT"))).toMatchObject({ action: "ACCEPT" });
    expect(parseAuditQuery(new URLSearchParams("since=nope"))).toHaveProperty("error");
    expect(parseAuditQuery(new URLSearchParams("since=2026-12-02&until=2026-12-01"))).toHaveProperty("error");
    expect(parseAuditQuery(new URLSearchParams("action=drop table"))).toHaveProperty("error");
  });
});
