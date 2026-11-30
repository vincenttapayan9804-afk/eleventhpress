# Integrations: API keys, webhooks and audit export

Dashboard → **Integrations** (institution administrators for their own
institution; the platform administrator for eleventhpress.com). Changing keys
or webhooks requires two-step sign-in on the account, and every change is
written to the audit log.

## API keys and /api/v1

- Keys look like `ep_<10 characters>_<43 characters>`. Only a SHA-256
  fingerprint is stored; the key is shown once.
- Permissions: `articles:read`, `audit:read`. Optional expiry (90 days,
  1 or 2 years). Revoking works at once.
- Send the key as `Authorization: Bearer ep_…` (or `X-API-Key`). Keys in the
  URL are refused. 300 requests a minute per key.

| Endpoint | Permission | Returns |
| --- | --- | --- |
| `GET /api/v1/me` | any | The key's institution and permissions |
| `GET /api/v1/articles?status=&limit=&cursor=` | articles:read | The institution's manuscripts and articles: id, title, status, DOI, dates |
| `GET /api/v1/audit-log?since=&until=&action=&limit=&cursor=` | audit:read | Audit entries, newest first |
| `GET /api/v1/audit-log.csv?since=&until=&action=` | audit:read | The same as CSV (up to 10,000 rows) |

Lists are paged: pass `nextCursor` from one page as `cursor` for the next.

## Webhooks

Events: `article.submitted`, `article.under_review`,
`article.revisions_requested`, `article.accepted`, `article.rejected`,
`article.published`, `article.retracted`, `article.withdrawn`, and (platform
only) `security.alert`. An event is sent when an article's status changes
through the normal workflow (`db.article.create`/`update`; see
`src/lib/db.ts`).

Each message is a JSON `POST`:

```json
{ "id": "whd_…", "type": "article.published", "created": "2026-12-01T09:00:00.000Z",
  "data": { "article": { "id": "…", "title": "…", "status": "PUBLISHED", "doi": "10.…", "journalId": "…", "publishedAt": "…", "url": "https://eleventhpress.com/article/…" } } }
```

Headers: `Eleventh-Press-Event`, `Eleventh-Press-Delivery` (unique id: use it
to ignore repeats) and `Eleventh-Press-Signature: t=<unix seconds>,v1=<hex>`,
where `v1 = HMAC-SHA256(secret, "<t>.<raw body>")`. Check it like this:

```js
const crypto = require("crypto");
function verify(secret, rawBody, header) {
  const p = Object.fromEntries(header.split(",").map((x) => x.split("=")));
  if (Math.abs(Date.now() / 1000 - Number(p.t)) > 300) return false;
  const mac = crypto.createHmac("sha256", secret).update(`${p.t}.${rawBody}`).digest("hex");
  return crypto.timingSafeEqual(Buffer.from(mac), Buffer.from(p.v1));
}
```

Reply with any 2xx status within 8 seconds. Anything else is retried after
1 minute, 5 minutes, 30 minutes, 2, 6, 12 and 24 hours (8 tries), and at
least once a day by the daily maintenance run. After 25 failures in a row the
webhook switches itself off; switch it back on in the dashboard once fixed.

Safety: only `https://` on port 443 to public internet addresses. The address
is checked again when connecting, so a DNS change cannot redirect messages to
an internal network, and redirects are not followed.

## Audit log download

Integrations → Audit log → Download CSV, with optional dates. Cells that start
with `=`, `+`, `-` or `@` are prefixed with `'` so spreadsheets don't run
them. Each download is recorded as `AUDIT_LOG_EXPORTED`.
