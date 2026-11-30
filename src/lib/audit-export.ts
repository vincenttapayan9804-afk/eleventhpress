/**
 * Audit-log export (CSV and paged JSON), for /api/v1/audit-log and the
 * dashboard download. Pure helpers, tested in audit-export.test.ts.
 */
export interface AuditRow {
  id: string;
  createdAt: Date;
  action: string;
  entityType: string;
  entityId: string;
  articleId: string | null;
  userId: string | null;
  metadata: string | null;
}

const COLUMNS = ["id", "createdAt", "action", "entityType", "entityId", "articleId", "userId", "metadata"] as const;

/** One CSV cell. Quotes when needed, and stops spreadsheet formulas (=, +, -, @) from running. */
export function csvCell(value: unknown): string {
  let s = value instanceof Date ? value.toISOString() : value == null ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function auditRowsToCsv(rows: AuditRow[]): string {
  const lines = [COLUMNS.join(",")];
  for (const r of rows) lines.push(COLUMNS.map((c) => csvCell(r[c])).join(","));
  return lines.join("\r\n") + "\r\n";
}

/** ?since=YYYY-MM-DD&until=YYYY-MM-DD&action=NAME, all optional. */
export function parseAuditQuery(p: URLSearchParams): { since: Date | null; until: Date | null; action: string | null } | { error: string } {
  const date = (k: string) => {
    const v = p.get(k);
    if (!v) return null;
    const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(v) ? `${v}T00:00:00Z` : v);
    return Number.isNaN(d.getTime()) ? undefined : d;
  };
  const since = date("since");
  const until = date("until");
  if (since === undefined || until === undefined) return { error: "since and until must be dates such as 2026-12-01" };
  if (since && until && since >= until) return { error: "since must be before until" };
  const action = p.get("action");
  if (action && !/^[A-Z0-9_]{2,60}$/.test(action)) return { error: "action must be an audit action name such as ACCEPT" };
  return { since, until, action: action || null };
}
