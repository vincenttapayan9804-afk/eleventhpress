/**
 * One-off, production only: adopts every ready policy draft in the
 * Compliance Register on the platform owner's behalf, at his written
 * instruction of 28 November 2026. See src/lib/compliance-auto-adopt.ts.
 *
 * Each adoption is dated, recorded as a review with a note saying how it was
 * made, and written to the audit log under the owner's account. Fails (so the
 * next deploy retries) if the owner's account is not found exactly once.
 *
 * Usage: bun run scripts/adopt-ready-policies.ts
 */
import { db } from "../src/lib/db";
import { addMonths, DEFAULT_REVIEW_MONTHS } from "../src/lib/compliance";
import { POLICY_DRAFTS } from "../src/lib/compliance-policy-drafts";
import { planAutoAdopt } from "../src/lib/compliance-auto-adopt";
import { PLATFORM_OWNER_WHERE } from "../src/lib/compliance-server";

const NOTE = "Adopted at the platform owner's written instruction of 28 November 2026 (one-time adoption during deploy).";

async function main() {
  const owners = await db.user.findMany({ where: { ...PLATFORM_OWNER_WHERE, fullName: { contains: "Tapayan", mode: "insensitive" } }, select: { id: true, fullName: true } });
  const owner = owners.length === 1 ? owners[0] : null;
  if (!owner) throw new Error(`Expected exactly one platform owner account, found ${owners.length}; nothing changed.`);

  // Make sure every starting draft exists (the same as the "Load starting drafts" button).
  const have = new Set((await db.compliancePolicy.findMany({ select: { slug: true } })).map((p) => p.slug));
  for (const d of POLICY_DRAFTS.filter((x) => !have.has(x.slug))) {
    await db.compliancePolicy.create({ data: { slug: d.slug, title: d.title, category: d.category, body: d.body, covers: d.covers, reviewIntervalMonths: DEFAULT_REVIEW_MONTHS } });
  }

  const rows = await db.compliancePolicy.findMany({ select: { id: true, slug: true, status: true, body: true, version: true, reviewIntervalMonths: true, title: true } });
  const edits = await db.auditLog.findMany({ where: { action: "COMPLIANCE_POLICY_SAVED", entityId: { in: rows.map((r) => r.id) } }, select: { entityId: true } });
  const plan = planAutoAdopt(POLICY_DRAFTS, rows, new Set(edits.map((e) => e.entityId)));

  for (const r of plan.refresh) {
    await db.compliancePolicy.update({ where: { id: r.id }, data: { title: r.draft.title, body: r.draft.body, covers: r.draft.covers } });
  }
  const on = new Date();
  for (const id of plan.adopt) {
    const p = rows.find((x) => x.id === id)!;
    await db.$transaction([
      db.compliancePolicy.update({ where: { id }, data: { status: "ADOPTED", adoptedAt: on, adoptedBy: owner.id, lastReviewedAt: on, nextReviewDue: addMonths(on, p.reviewIntervalMonths) } }),
      db.complianceReview.create({ data: { policyId: id, reviewedAt: on, reviewedBy: owner.id, outcome: "UPDATED", notes: `${NOTE} Version ${p.version}.`, version: p.version } }),
      db.auditLog.create({ data: { userId: owner.id, action: "COMPLIANCE_POLICY_ADOPTED", entityType: "COMPLIANCE", entityId: id, metadata: JSON.stringify({ slug: p.slug, version: p.version, bulk: true, via: "deploy", instructedOn: "2026-11-28" }) } }),
    ]);
  }
  console.log(`Policies: ${plan.refresh.length} refreshed to the latest draft, ${plan.adopt.length} adopted for ${owner.fullName}, ${plan.skipped.length} left as drafts${plan.skipped.length ? ": " + plan.skipped.map((s) => s.slug).join(", ") : ""}.`);
}

main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
