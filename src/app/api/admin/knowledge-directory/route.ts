import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requirePlatformSuperAdmin } from "@/lib/tenant-auth";
import { opportunityFingerprint, opportunityInputSchema } from "@/lib/knowledge-directory";
import { auditDirectory, toAdmin, uniqueSlug } from "@/lib/knowledge-directory-server";
import { STARTER_DRAFTS } from "@/lib/knowledge-directory-starters";

export const dynamic = "force-dynamic";

const QUEUES = ["review", "submissions", "published", "recheck", "suspended", "closed", "rejected", "all"] as const;
type Queue = (typeof QUEUES)[number];

/**
 * GET /api/admin/knowledge-directory?queue=review&q=
 * The checkers' review desk: every listing in a queue, with its
 * completeness checklist, plus a count for each queue. Platform super admin only.
 */
export async function GET(req: NextRequest) {
  const auth = await requirePlatformSuperAdmin(req.headers);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const sp = req.nextUrl.searchParams;
  const queue: Queue = (QUEUES as readonly string[]).includes(sp.get("queue") ?? "") ? (sp.get("queue") as Queue) : "review";
  const q = (sp.get("q") ?? "").trim().slice(0, 100);
  const now = new Date();
  const recheckBefore = new Date(now.getTime() - 30 * 86_400_000);

  const queueWhere: Record<Queue, Prisma.OpportunityWhereInput> = {
    review: { publishState: "DRAFT" },
    submissions: { publishState: "DRAFT", verification: "COMMUNITY" },
    published: { publishState: "PUBLISHED" },
    recheck: { publishState: "PUBLISHED", verification: "VERIFIED", OR: [{ lastVerifiedAt: null }, { lastVerifiedAt: { lt: recheckBefore } }] },
    suspended: { publishState: "SUSPENDED" },
    closed: { publishState: "PUBLISHED", rolling: false, closesAt: { lt: now } },
    rejected: { publishState: { in: ["REJECTED", "ARCHIVED"] } },
    all: {},
  };
  const search: Prisma.OpportunityWhereInput = q
    ? { OR: [{ title: { contains: q, mode: "insensitive" } }, { organiserName: { contains: q, mode: "insensitive" } }, { slug: { contains: q.toLowerCase() } }] }
    : {};

  const [rows, ...counts] = await Promise.all([
    db.opportunity.findMany({ where: { AND: [queueWhere[queue], search] }, orderBy: [{ updatedAt: "desc" }], take: 300 }),
    ...QUEUES.map((k) => db.opportunity.count({ where: queueWhere[k] })),
  ]);
  const have = new Set((await db.opportunity.findMany({ where: { starterKey: { not: null } }, select: { starterKey: true } })).map((r) => r.starterKey));

  return NextResponse.json({
    now: now.toISOString(),
    queue,
    counts: Object.fromEntries(QUEUES.map((k, i) => [k, counts[i]])),
    items: rows.map((r) => toAdmin(r, now)),
    startersAvailable: STARTER_DRAFTS.filter((s) => !have.has(s.key)).length,
  });
}

/** POST /api/admin/knowledge-directory — a new listing, always saved as a draft. */
export async function POST(req: NextRequest) {
  const auth = await requirePlatformSuperAdmin(req.headers);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const body = await req.json().catch(() => null);
  const parsed = opportunityInputSchema.safeParse(body?.data ?? body);
  if (!parsed.success) return NextResponse.json({ error: "Please fix the highlighted fields", issues: parsed.error.issues }, { status: 400 });
  const d = parsed.data;

  const fingerprint = opportunityFingerprint(d.title, d.organiserName, d.closesAt, d.rolling);
  if (!body?.force) {
    const dup = await db.opportunity.findFirst({ where: { fingerprint }, select: { id: true, slug: true, title: true } });
    if (dup) return NextResponse.json({ error: "This looks like a listing that already exists", duplicate: dup }, { status: 409 });
  }

  const created = await db.opportunity.create({
    data: { ...d, slug: await uniqueSlug(d.title), fingerprint, publishState: "DRAFT", verification: "SOURCE_LISTED", submittedById: auth.session.userId },
  });
  await auditDirectory(auth.session.userId, "DIRECTORY_CREATE", created.id, { title: created.title });
  return NextResponse.json({ item: toAdmin(created) }, { status: 201 });
}
