import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requirePlatformSuperAdmin } from "@/lib/tenant-auth";
import { opportunityFingerprint } from "@/lib/knowledge-directory";
import { auditDirectory, uniqueSlug } from "@/lib/knowledge-directory-server";
import { STARTER_DRAFTS } from "@/lib/knowledge-directory-starters";

export const dynamic = "force-dynamic";

/**
 * POST /api/admin/knowledge-directory/starters
 * Loads the starter drafts that aren't in the directory yet. They arrive as
 * unpublished drafts; nothing goes live until a checker publishes it.
 */
export async function POST(req: NextRequest) {
  const auth = await requirePlatformSuperAdmin(req.headers);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const have = new Set((await db.opportunity.findMany({ where: { starterKey: { not: null } }, select: { starterKey: true } })).map((r) => r.starterKey));
  let added = 0;
  for (const s of STARTER_DRAFTS) {
    if (have.has(s.key)) continue;
    await db.opportunity.create({
      data: {
        slug: await uniqueSlug(s.title),
        starterKey: s.key,
        title: s.title,
        summary: s.summary,
        area: s.area,
        areas: s.areas ?? [],
        funding: s.funding,
        selection: s.selection,
        format: s.format,
        hasFee: s.hasFee ?? null,
        organiserName: s.organiserName,
        officialUrl: s.officialUrl,
        checkNote: s.checkNote,
        fingerprint: opportunityFingerprint(s.title, s.organiserName, null),
        publishState: "DRAFT",
        verification: "SOURCE_LISTED",
      },
    });
    added++;
  }
  await auditDirectory(auth.session.userId, "DIRECTORY_LOAD_STARTERS", "starters", { added });
  return NextResponse.json({ added });
}
