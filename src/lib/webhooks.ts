import crypto from "crypto";
import dns from "dns";
import https from "https";
import net from "net";

/**
 * Signed outbound webhooks for tenants.
 *
 * Delivery: each event becomes one WebhookDelivery per subscribed endpoint.
 * It is sent straight after the change that caused it (see emitArticleEvent),
 * and anything not delivered is retried with growing gaps by later sends and
 * by the daily maintenance run. After MAX_ATTEMPTS a delivery is marked
 * FAILED; after DISABLE_AFTER failures in a row the endpoint is switched off.
 *
 * Safety: only https:// on port 443 to public addresses. The address is
 * checked when the connection is made (not just when the URL is saved), so a
 * DNS change cannot point a saved endpoint at an internal address. Redirects
 * are not followed.
 *
 * Signature (in the style of Stripe): header
 *   Eleventh-Press-Signature: t=<unix seconds>,v1=<hex HMAC-SHA256(secret, "<t>.<body>")>
 * Receivers should recompute it and reject requests older than 5 minutes.
 */

export const WEBHOOK_EVENTS = [
  "article.submitted",
  "article.under_review",
  "article.revisions_requested",
  "article.accepted",
  "article.rejected",
  "article.published",
  "article.retracted",
  "article.withdrawn",
  "webhook.test",
] as const;
export type WebhookEvent = (typeof WEBHOOK_EVENTS)[number];

export const EVENT_LABELS: Record<WebhookEvent, string> = {
  "article.submitted": "A manuscript is submitted",
  "article.under_review": "A manuscript goes to peer review",
  "article.revisions_requested": "Revisions are requested",
  "article.accepted": "A manuscript is accepted",
  "article.rejected": "A manuscript is rejected",
  "article.published": "An article is published",
  "article.retracted": "An article is retracted",
  "article.withdrawn": "A manuscript is withdrawn",
  "webhook.test": "Test message (sent from the dashboard)",
};

/** Article status → event. Statuses not listed send nothing. */
const STATUS_EVENTS: Record<string, WebhookEvent> = {
  SUBMITTED: "article.submitted",
  UNDER_REVIEW: "article.under_review",
  REVISIONS_REQUIRED: "article.revisions_requested",
  ACCEPTED: "article.accepted",
  REJECTED: "article.rejected",
  PUBLISHED: "article.published",
  RETRACTED: "article.retracted",
  WITHDRAWN: "article.withdrawn",
};

export function eventForStatus(status: string | null | undefined): WebhookEvent | null {
  return (status && STATUS_EVENTS[status]) || null;
}

export const MAX_ATTEMPTS = 8;
export const DISABLE_AFTER = 25;
const TIMEOUT_MS = 8000;

/** Wait before attempt n+1 (n = attempts already made): 1 min, 5 min, 30 min, 2 h, 6 h, 12 h, 24 h. */
export function retryDelayMs(attemptsMade: number): number {
  const steps = [60_000, 5 * 60_000, 30 * 60_000, 2 * 3_600_000, 6 * 3_600_000, 12 * 3_600_000, 24 * 3_600_000];
  return steps[Math.min(Math.max(attemptsMade - 1, 0), steps.length - 1)];
}

export function cleanEvents(input: unknown): WebhookEvent[] {
  const list = Array.isArray(input) ? input : typeof input === "string" ? input.split(/\s+/) : [];
  return WEBHOOK_EVENTS.filter((e) => e !== "webhook.test" && list.includes(e));
}

// ---- address safety -------------------------------------------------------

/** True for any address that is not on the public internet. */
export function isPrivateAddress(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    return (
      a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 192 && b === 0) ||
      (a === 198 && (b === 18 || b === 19))
    );
  }
  if (net.isIPv6(ip)) {
    const v = ip.toLowerCase();
    if (v === "::" || v === "::1") return true;
    const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(v);
    if (mapped) return isPrivateAddress(mapped[1]);
    return /^(fc|fd|fe8|fe9|fea|feb|ff)/.test(v) || v.startsWith("64:ff9b:") || v.startsWith("2001:db8:");
  }
  return true;
}

/** Checks a URL before it is saved. Returns an error message, or null when it is acceptable. */
export function webhookUrlProblem(raw: string): string | null {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return "Enter a full address starting with https://";
  }
  if (u.protocol !== "https:") return "The address must start with https://";
  if (u.username || u.password) return "Don't put a user name or password in the address";
  if (u.port && u.port !== "443") return "Only the standard https port (443) is allowed";
  const host = u.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (net.isIP(host)) return isPrivateAddress(host) ? "That address is not on the public internet" : "Use a domain name, not an IP address";
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal") || !host.includes(".")) {
    return "That address is not on the public internet";
  }
  if (raw.length > 500) return "The address is too long";
  return null;
}

/** DNS lookup that refuses private addresses, used for the actual connection. */
function safeLookup(hostname: string, options: dns.LookupOptions, cb: (err: NodeJS.ErrnoException | null, address: string | dns.LookupAddress[], family?: number) => void) {
  dns.lookup(hostname, { ...options, all: true }, (err, addresses) => {
    if (err) return cb(err, "", 0);
    const list = addresses as dns.LookupAddress[];
    if (!list.length || list.some((a) => isPrivateAddress(a.address))) {
      const e: NodeJS.ErrnoException = new Error("Refused: the address resolves to a non-public network");
      e.code = "EPRIVATE";
      return cb(e, "", 0);
    }
    if (options.all) return cb(null, list);
    cb(null, list[0].address, list[0].family);
  });
}

// ---- signing --------------------------------------------------------------

export function signatureHeader(secret: string, body: string, unixSeconds: number): string {
  const mac = crypto.createHmac("sha256", secret).update(`${unixSeconds}.${body}`).digest("hex");
  return `t=${unixSeconds},v1=${mac}`;
}

/** What a receiver does: true when the header matches and is no older than toleranceSec. */
export function verifySignature(secret: string, body: string, header: string, nowSec: number, toleranceSec = 300): boolean {
  const parts = Object.fromEntries(header.split(",").map((p) => p.split("=") as [string, string]));
  const t = Number(parts.t);
  if (!t || !parts.v1 || Math.abs(nowSec - t) > toleranceSec) return false;
  const expected = signatureHeader(secret, body, t).split("v1=")[1];
  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(parts.v1, "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function newWebhookSecret(): string {
  return `whsec_${crypto.randomBytes(32).toString("base64url")}`;
}

// ---- sending --------------------------------------------------------------

export interface SendResult {
  ok: boolean;
  status: number | null;
  error: string | null;
}

/** POSTs the body over https to a public address. Never follows redirects. */
export function postSigned(url: string, body: string, headers: Record<string, string>): Promise<SendResult> {
  return new Promise((resolve) => {
    const problem = webhookUrlProblem(url);
    if (problem) return resolve({ ok: false, status: null, error: problem });
    const u = new URL(url);
    const req = https.request(
      {
        method: "POST",
        host: u.hostname,
        port: 443,
        path: `${u.pathname}${u.search}`,
        headers: { "content-type": "application/json", "user-agent": "EleventhPress-Webhooks/1.0", "content-length": Buffer.byteLength(body), ...headers },
        lookup: safeLookup as never,
        timeout: TIMEOUT_MS,
      },
      (res) => {
        res.resume(); // the body is not used
        const status = res.statusCode ?? 0;
        const ok = status >= 200 && status < 300;
        resolve({ ok, status, error: ok ? null : status >= 300 && status < 400 ? `Redirect (${status}) not followed` : `HTTP ${status}` });
      }
    );
    req.on("timeout", () => req.destroy(new Error(`No response within ${TIMEOUT_MS / 1000} seconds`)));
    req.on("error", (e) => resolve({ ok: false, status: null, error: e.message.slice(0, 200) }));
    req.end(body);
  });
}

// ---- database side --------------------------------------------------------

/** The tenant an article belongs to; platform journals (no tenant) belong to the platform tenant. */
async function tenantOfArticle(articleId: string): Promise<string | null> {
  const { rawDb } = await import("./db");
  const a = await rawDb.article.findUnique({ where: { id: articleId }, select: { journal: { select: { tenantId: true } } } });
  if (!a) return null;
  if (a.journal.tenantId) return a.journal.tenantId;
  const platform = await rawDb.tenant.findFirst({ where: { isPlatform: true }, select: { id: true } });
  return platform?.id ?? null;
}

/** Queues an event for every active endpoint of the tenant subscribed to it. Returns the new delivery ids. */
export async function enqueueEvent(tenantId: string, event: WebhookEvent, data: Record<string, unknown>): Promise<string[]> {
  const { rawDb } = await import("./db");
  const endpoints = await rawDb.webhookEndpoint.findMany({ where: { tenantId, active: true }, select: { id: true, events: true } });
  const targets = event === "webhook.test" ? endpoints : endpoints.filter((e) => e.events.split(/\s+/).includes(event));
  const ids: string[] = [];
  for (const e of targets) {
    const id = `whd_${crypto.randomBytes(12).toString("hex")}`;
    const payload = JSON.parse(JSON.stringify({ id, type: event, created: new Date().toISOString(), data }));
    await rawDb.webhookDelivery.create({ data: { id, endpointId: e.id, event, payload } });
    ids.push(id);
  }
  return ids;
}

/** Called after an article's status changes. Never throws: a webhook problem must not break the editorial action. */
export async function emitArticleEvent(articleId: string, status: string): Promise<void> {
  const event = eventForStatus(status);
  if (!event) return;
  try {
    const { rawDb } = await import("./db");
    const tenantId = await tenantOfArticle(articleId);
    if (!tenantId) return;
    if (!(await rawDb.webhookEndpoint.count({ where: { tenantId, active: true } }))) return;
    const a = await rawDb.article.findUnique({ where: { id: articleId }, select: { id: true, title: true, status: true, doi: true, journalId: true, publishedAt: true } });
    if (!a) return;
    const { APP_BASE_URL } = await import("./site");
    const ids = await enqueueEvent(tenantId, event, {
      article: { id: a.id, title: a.title, status: a.status, doi: a.doi, journalId: a.journalId, publishedAt: a.publishedAt, url: `${APP_BASE_URL}/article/${a.id}` },
    });
    if (ids.length) scheduleDelivery(ids);
  } catch (e) {
    console.error("[webhooks] could not queue an event", e);
  }
}

/** Sends right after the response when running inside a request; otherwise the next sweep sends it. */
function scheduleDelivery(ids: string[]) {
  const run = () => deliverPending({ ids }).catch((e) => console.error("[webhooks] delivery failed", e));
  import("next/server")
    .then(({ after }) => {
      try {
        after(run);
      } catch {
        void run();
      }
    })
    .catch(() => void run());
}

/** Sends due deliveries (or the given ones). Returns counts. */
export async function deliverPending(opts: { ids?: string[]; limit?: number } = {}): Promise<{ sent: number; failed: number; retrying: number }> {
  const { rawDb } = await import("./db");
  const { decryptField } = await import("./field-encryption");
  const now = new Date();
  const due = await rawDb.webhookDelivery.findMany({
    where: opts.ids ? { id: { in: opts.ids }, status: "PENDING" } : { status: "PENDING", nextAttemptAt: { lte: now } },
    include: { endpoint: true },
    orderBy: { createdAt: "asc" },
    take: opts.limit ?? 100,
  });
  let sent = 0, failed = 0, retrying = 0;
  for (const d of due) {
    if (!d.endpoint.active) continue;
    const body = JSON.stringify(d.payload);
    const t = Math.floor(Date.now() / 1000);
    const result = await postSigned(d.endpoint.url, body, {
      "Eleventh-Press-Signature": signatureHeader(decryptField(d.endpoint.secretEnc), body, t),
      "Eleventh-Press-Event": d.event,
      "Eleventh-Press-Delivery": d.id,
    });
    const attempts = d.attempts + 1;
    if (result.ok) {
      sent++;
      await rawDb.webhookDelivery.update({ where: { id: d.id }, data: { status: "DELIVERED", attempts, responseStatus: result.status, error: null, deliveredAt: new Date(), nextAttemptAt: null } });
      await rawDb.webhookEndpoint.update({ where: { id: d.endpointId }, data: { consecutiveFailures: 0, lastSuccessAt: new Date() } });
    } else {
      const giveUp = attempts >= MAX_ATTEMPTS;
      giveUp ? failed++ : retrying++;
      await rawDb.webhookDelivery.update({
        where: { id: d.id },
        data: { status: giveUp ? "FAILED" : "PENDING", attempts, responseStatus: result.status, error: result.error, nextAttemptAt: giveUp ? null : new Date(Date.now() + retryDelayMs(attempts)) },
      });
      const ep = await rawDb.webhookEndpoint.update({ where: { id: d.endpointId }, data: { consecutiveFailures: { increment: 1 }, lastFailureAt: new Date() } });
      if (ep.consecutiveFailures >= DISABLE_AFTER && ep.active) {
        await rawDb.webhookEndpoint.update({ where: { id: ep.id }, data: { active: false, disabledReason: `Switched off after ${DISABLE_AFTER} failed deliveries in a row` } });
      }
    }
  }
  return { sent, failed, retrying };
}
