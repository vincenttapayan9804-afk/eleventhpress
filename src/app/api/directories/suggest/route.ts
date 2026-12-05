import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionFromHeaders } from "@/lib/auth";
import { checkRateLimit } from "@/lib/ratelimit";
import { extractRequestIp } from "@/lib/institutions";
import { uniqueSlug } from "@/lib/knowledge-directory-server";
import { opportunityFingerprint } from "@/lib/knowledge-directory";
import { entrySuggestionSchema, reviewAreaFor, reviewNoteFor } from "@/lib/directories/suggest";

export const dynamic = "force-dynamic";

/**
 * POST /api/directories/suggest
 * Anyone can suggest an organisation or resource for one of the directories.
 * Same rules as Knowledge Directory suggestions: saved as an unpublished
 * community draft in the shared review queue, never published automatically,
 * and limited to 5 an hour per address.
 */
export async function POST(req: NextRequest) {
  const rl = await checkRateLimit(`directory-submit:${extractRequestIp(req.headers)}`, 5, 3600);
  if (!rl.ok) return NextResponse.json({ error: "You've sent several suggestions already. Please try again in an hour." }, { status: 429 });

  const parsed = entrySuggestionSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    if (parsed.error.issues.some((i) => i.path[0] === "website")) return NextResponse.json({ ok: true });
    return NextResponse.json({ error: "Please check the highlighted fields", issues: parsed.error.issues }, { status: 400 });
  }
  const d = parsed.data;
  const session = getSessionFromHeaders(req.headers);
  const title = `[Directory suggestion] ${d.name}`;
  const fingerprint = opportunityFingerprint(title, d.name, null);
  const dup = await db.opportunity.findFirst({ where: { fingerprint }, select: { id: true } });
  if (dup) return NextResponse.json({ ok: true, duplicate: true });
  await db.opportunity.create({
    data: {
      slug: await uniqueSlug(`directory ${d.name}`),
      title,
      fingerprint,
      summary: d.summary,
      area: reviewAreaFor(d.directory),
      subtype: `directory:${d.directory}`,
      organiserName: d.name,
      officialUrl: d.officialUrl,
      submitterEmail: d.submitterEmail,
      submittedById: session?.userId ?? null,
      publishState: "DRAFT",
      verification: "COMMUNITY",
      checkNote: reviewNoteFor(d.directory),
    },
  });
  return NextResponse.json({ ok: true }, { status: 201 });
}
