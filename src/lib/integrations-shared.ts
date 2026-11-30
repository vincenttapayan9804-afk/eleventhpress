/** Names and labels shared by the server code and the Integrations dashboard (no Node imports here). */
export const API_SCOPES = ["articles:read", "audit:read"] as const;
export type ApiScope = (typeof API_SCOPES)[number];

export const SCOPE_LABELS: Record<ApiScope, string> = {
  "articles:read": "Read your manuscripts and articles (titles, status, dates, DOIs)",
  "audit:read": "Read your audit log",
};

export const WEBHOOK_EVENTS = [
  "article.submitted",
  "article.under_review",
  "article.revisions_requested",
  "article.accepted",
  "article.rejected",
  "article.published",
  "article.retracted",
  "article.withdrawn",
  "security.alert",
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
  "security.alert": "Daily security alert (platform only: counts of unusual activity)",
  "webhook.test": "Test message (sent from the dashboard)",
};
