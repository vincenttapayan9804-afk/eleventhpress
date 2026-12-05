import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { requirePlatformSuperAdmin } from "@/lib/tenant-auth";
import { opportunityFingerprint, opportunityInputSchema, verifyIssues } from "@/lib/knowledge-directory";
import { auditDirectory, toAdmin, uniqueSlug } from "@/lib/knowledge-directory-server";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  /** What to do after saving any changes. "save" only saves. */
  action: z.enum(["save", "publish", "verify", "suspend", "reject", "archive", "draft"]).default("save"),
  /** For "publish": the trust level shown. "Officially verified" goes through "verify" instead. */
  verification: z.enum(["SOURCE_LISTED", "COMMUNITY"]).optional(),
  /** Every editable field (the form always sends the whole listing). */
  data: z.unknown().optional(),
  /** Short reason, required to suspend or reject. */
  reason: z.string().trim().max(500).optional(),
});

/**
 * PATCH /api/admin/knowledge-directory/[id]
 * Save a listing and/or move it through the workflow. "verify" is refused
 * until the governance checklist is complete and an evidence link is set,
 * so "Officially verified" can never be applied by mistake.
 */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requirePlatformSuperAdmin(req.headers);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { id } = await params;

  const existing = await db.opportunity.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: "Listing not found" }, { status: 404 });

  const body = bodySchema.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const { action, reason } = body.data;

  const update: Prisma.OpportunityUpdateInput = {};
  if (body.data.data !== undefined) {
    const parsed = opportunityInputSchema.safeParse(body.data.data);
    if (!parsed.success) return NextResponse.json({ error: "Please fix the highlighted fields", issues: parsed.error.issues }, { status: 400 });
    const d = parsed.data;
    Object.assign(update, d, {
      fingerprint: opportunityFingerprint(d.title, d.organiserName, d.closesAt, d.rolling),
      ...(d.title !== existing.title && existing.publishState === "DRAFT" ? { slug: await uniqueSlug(d.title, id) } : {}),
    });
  }
  const merged = { ...existing, ...(update as object) } as typeof existing;

  if ((action === "suspend" || action === "reject") && !reason) {
    return NextResponse.json({ error: "Please give a short reason" }, { status: 400 });
  }
  switch (action) {
    case "publish":
      update.publishState = "PUBLISHED";
      update.verification = body.data.verification ?? (existing.verification === "VERIFIED" ? "VERIFIED" : existing.verification);
      break;
    case "verify": {
      const issues = verifyIssues(merged);
      if (issues.length) return NextResponse.json({ error: "Not ready to mark as officially verified", issues }, { status: 422 });
      Object.assign(update, { publishState: "PUBLISHED", verification: "VERIFIED", lastVerifiedAt: new Date(), verifiedById: auth.session.userId });
      break;
    }
    case "suspend":
      Object.assign(update, { publishState: "SUSPENDED", checkNote: `Suspended: ${reason}` });
      break;
    case "reject":
      Object.assign(update, { publishState: "REJECTED", checkNote: `Rejected: ${reason}` });
      break;
    case "archive":
      update.publishState = "ARCHIVED";
      break;
    case "draft":
      update.publishState = "DRAFT";
      break;
  }

  const saved = await db.opportunity.update({ where: { id }, data: update });
  await auditDirectory(auth.session.userId, `DIRECTORY_${action.toUpperCase()}`, id, {
    title: saved.title,
    from: existing.publishState,
    to: saved.publishState,
    verification: saved.verification,
    ...(reason ? { reason } : {}),
  });
  return NextResponse.json({ item: toAdmin(saved) });
}

/** DELETE — removes a listing for good (drafts and rejected ones; published ones are archived instead). */
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requirePlatformSuperAdmin(req.headers);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { id } = await params;
  const existing = await db.opportunity.findUnique({ where: { id }, select: { id: true, title: true, publishState: true } });
  if (!existing) return NextResponse.json({ error: "Listing not found" }, { status: 404 });
  if (existing.publishState === "PUBLISHED" || existing.publishState === "SUSPENDED") {
    return NextResponse.json({ error: "Live listings can't be deleted. Archive it instead, so it stays on record in the audit trail." }, { status: 409 });
  }
  await db.opportunity.delete({ where: { id } });
  await auditDirectory(auth.session.userId, "DIRECTORY_DELETE", id, { title: existing.title });
  return NextResponse.json({ ok: true });
}
