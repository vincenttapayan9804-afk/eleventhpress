import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionFromHeaders } from "@/lib/auth";
import { checkRateLimit } from "@/lib/ratelimit";
import { extractRequestIp } from "@/lib/institutions";
import { opportunityFingerprint, submissionSchema } from "@/lib/knowledge-directory";
import { uniqueSlug } from "@/lib/knowledge-directory-server";

export const dynamic = "force-dynamic";

/**
 * POST /api/knowledge-directory/submit
 * Anyone can suggest an opportunity. It is saved as an unpublished
 * "Community-submitted" draft for a checker to review; nothing appears on
 * the site until a person publishes it. Limited to 5 an hour per address.
 */
export async function POST(req: NextRequest) {
  const rl = await checkRateLimit(`directory-submit:${extractRequestIp(req.headers)}`, 5, 3600);
  if (!rl.ok) return NextResponse.json({ error: "You've sent several suggestions already. Please try again in an hour." }, { status: 429 });

  const parsed = submissionSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    // A filled honeypot gets a quiet "thanks", so bots learn nothing.
    if (parsed.error.issues.some((i) => i.path[0] === "website")) return NextResponse.json({ ok: true });
    return NextResponse.json({ error: "Please check the highlighted fields", issues: parsed.error.issues }, { status: 400 });
  }
  const d = parsed.data;
  const fingerprint = opportunityFingerprint(d.title, d.organiserName, d.closesAt);
  const dup = await db.opportunity.findFirst({ where: { fingerprint }, select: { slug: true } });
  const session = getSessionFromHeaders(req.headers);

  await db.opportunity.create({
    data: {
      slug: await uniqueSlug(d.title),
      title: d.title,
      summary: d.summary,
      area: d.area,
      organiserName: d.organiserName,
      officialUrl: d.officialUrl,
      closesAt: d.closesAt,
      submitterEmail: d.submitterEmail,
      submittedById: session?.userId ?? null,
      fingerprint,
      publishState: "DRAFT",
      verification: "COMMUNITY",
      checkNote: dup ? `Possible duplicate of /directory/${dup.slug}` : "Community suggestion: check the official link before publishing.",
    },
  });
  return NextResponse.json({ ok: true }, { status: 201 });
}
