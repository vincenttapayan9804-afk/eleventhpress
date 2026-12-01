import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getSessionFromHeaders } from "@/lib/auth";
import { parseBody } from "@/lib/validate";
import { canActOnArticle, OTHER_INSTITUTION_ERROR } from "@/lib/tenant-auth";
import { kindOf, linkProblem, normaliseDoi, RELATION_TYPES, repositoryFor } from "@/lib/scholarly-links";

const EDITORS = ["EDITOR", "ASSOCIATE_EDITOR", "SUPER_ADMIN", "TENANT_ADMIN"];
const MAX_LINKS = 25;

async function access(req: NextRequest, articleId: string) {
  const article = await db.article.findUnique({ where: { id: articleId }, select: { id: true, status: true, correspondingAuthorId: true, reviewReportDoi: true } });
  if (!article) return { article: null, canEdit: false, session: null } as const;
  const session = getSessionFromHeaders(req.headers);
  const isAuthor = !!session && article.correspondingAuthorId === session.userId;
  const isEditor = !!session && EDITORS.includes(session.role) && (await canActOnArticle(session, articleId));
  return { article, canEdit: isAuthor || isEditor, session } as const;
}

/**
 * GET  /api/articles/[id]/data-links — the article's datasets, code and review report (public once published).
 * POST /api/articles/[id]/data-links { url, doi?, title, relationType } — the corresponding author or an editor adds one.
 * DELETE /api/articles/[id]/data-links?linkId=… — the same people remove one.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const a = await access(req, id);
  if (!a.article || (a.article.status !== "PUBLISHED" && !a.canEdit)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const links = await db.datasetLink.findMany({
    where: { articleId: id },
    orderBy: { createdAt: "asc" },
    select: { id: true, datasetDoi: true, datasetUrl: true, datasetTitle: true, repository: true, relationType: true, createdAt: true },
  });
  return NextResponse.json({ links: links.map((l) => ({ ...l, kind: kindOf(l.repository) })), reviewReportDoi: a.article.reviewReportDoi, canEdit: a.canEdit });
}

const Body = z.object({
  url: z.string().trim().max(1000),
  doi: z.string().trim().max(300).optional(),
  title: z.string().trim().min(1).max(300),
  relationType: z.enum(RELATION_TYPES).default("isSupplementedBy"),
});

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const a = await access(req, id);
  if (!a.session) return NextResponse.json({ error: "Sign in first" }, { status: 401 });
  if (!a.article) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!a.canEdit) return NextResponse.json({ error: OTHER_INSTITUTION_ERROR }, { status: 403 });
  const parsed = await parseBody(req, Body);
  if (!parsed.ok) return parsed.response;
  const b = parsed.data;
  const problem = linkProblem(b);
  if (problem) return NextResponse.json({ error: problem }, { status: 400 });
  if ((await db.datasetLink.count({ where: { articleId: id } })) >= MAX_LINKS) return NextResponse.json({ error: `Up to ${MAX_LINKS} links per article` }, { status: 400 });
  const doi = normaliseDoi(b.doi) ?? normaliseDoi(b.url);
  const link = await db.datasetLink.create({
    data: { articleId: id, repository: repositoryFor(b.url, doi), datasetDoi: doi, datasetUrl: b.url, datasetTitle: b.title, relationType: b.relationType, depositorId: a.session.userId },
  });
  await db.auditLog.create({ data: { userId: a.session.userId, action: "DATA_LINK_ADDED", entityType: "ARTICLE", entityId: id, articleId: id, metadata: JSON.stringify({ linkId: link.id, doi, url: b.url, relationType: b.relationType }) } });
  return NextResponse.json({ link: { ...link, kind: kindOf(link.repository) } }, { status: 201 });
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const a = await access(req, id);
  if (!a.session) return NextResponse.json({ error: "Sign in first" }, { status: 401 });
  if (!a.article || !a.canEdit) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const linkId = new URL(req.url).searchParams.get("linkId") ?? "";
  const link = await db.datasetLink.findFirst({ where: { id: linkId, articleId: id } });
  if (!link) return NextResponse.json({ error: "Not found" }, { status: 404 });
  await db.datasetLink.delete({ where: { id: link.id } });
  await db.auditLog.create({ data: { userId: a.session.userId, action: "DATA_LINK_REMOVED", entityType: "ARTICLE", entityId: id, articleId: id, metadata: JSON.stringify({ url: link.datasetUrl }) } });
  return NextResponse.json({ ok: true });
}
