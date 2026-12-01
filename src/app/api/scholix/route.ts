import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { APP_BASE_URL } from "@/lib/site";
import { normaliseDoi, scholixLinks } from "@/lib/scholarly-links";

export const revalidate = 3600;

/**
 * GET /api/scholix?doi=10.… (or ?articleId=…) — Scholix v4 link-information
 * packages for a published article: its datasets, code and open peer-review
 * report. Public; the format read by Scholexplorer/OpenAIRE and data-citation
 * services (https://scholix.org).
 */
export async function GET(req: NextRequest) {
  const p = new URL(req.url).searchParams;
  const doi = normaliseDoi(p.get("doi"));
  const articleId = p.get("articleId");
  if (!doi && !articleId) return NextResponse.json({ error: "Give ?doi= or ?articleId=" }, { status: 400 });
  const article = await db.article.findFirst({
    where: { status: "PUBLISHED", ...(doi ? { doi: { equals: doi, mode: "insensitive" } } : { id: articleId! }) },
    select: { id: true, doi: true, title: true, publishedAt: true, reviewReportDoi: true, journal: { select: { name: true } } },
  });
  if (!article) return NextResponse.json({ error: "No published article with that identifier" }, { status: 404 });
  const links = await db.datasetLink.findMany({ where: { articleId: article.id }, orderBy: { createdAt: "asc" } });
  const publisher = article.journal?.name || "Eleventh Press International Publishing";
  const data = scholixLinks({ doi: article.doi, url: `${APP_BASE_URL}/article/${article.id}`, title: article.title, publishedAt: article.publishedAt }, links, article.reviewReportDoi, publisher);
  return NextResponse.json({ total: data.length, links: data }, { headers: { "Access-Control-Allow-Origin": "*" } });
}
