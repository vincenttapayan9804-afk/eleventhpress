/**
 * One-time adoption of the ready policy drafts, run during the production
 * deploy at the platform owner's written instruction (28 November 2026).
 *
 * Rules, the same as the "Adopt all ready policies" button:
 *  - a draft with an open [CONFIRM: …] note is never adopted;
 *  - a policy the owner has already adopted, retired or edited is left alone.
 * A starting draft that nobody has edited is first brought up to the latest
 * text, so what is adopted matches what the platform does today.
 */
import { canAdopt } from "@/lib/compliance";

export interface DraftText { slug: string; title: string; body: string; covers: string }
export interface PolicyRow { id: string; slug: string; status: string; body: string }

/** Pure: which rows to refresh with the latest draft text, and which can then be adopted. */
export function planAutoAdopt(drafts: DraftText[], rows: PolicyRow[], editedIds: Set<string>) {
  const bySlug = new Map(drafts.map((d) => [d.slug, d]));
  const refresh: { id: string; draft: DraftText }[] = [];
  const adopt: string[] = [];
  const skipped: { slug: string; reason: string }[] = [];
  for (const r of rows) {
    if (r.status !== "DRAFT") continue;
    const d = bySlug.get(r.slug);
    const edited = editedIds.has(r.id);
    const body = d && !edited ? d.body : r.body;
    if (d && !edited && d.body !== r.body) refresh.push({ id: r.id, draft: d });
    const check = canAdopt(body);
    if (check.ok) adopt.push(r.id);
    else skipped.push({ slug: r.slug, reason: check.reason });
  }
  return { refresh, adopt, skipped };
}
