import { NextRequest, NextResponse } from "next/server";
import sharp from "sharp";
import { db } from "@/lib/db";
import { getObject } from "@/lib/storage";
import { APP_BASE_URL } from "@/lib/site";
import { buildManifest, decodeDataUri, extractFigures, figureLabel, type CanvasInput } from "@/lib/iiif";

/**
 * IIIF Presentation 3.0 (public, published content only):
 *   GET /api/iiif/article/<id>/manifest       the article's figures
 *   GET /api/iiif/article/<id>/figure/<n>     one figure image
 *   GET /api/iiif/magazine/<pieceId>/manifest a magazine piece's lead image and in-text images
 *   GET /api/iiif/magazine/<pieceId>/image/<n>
 * Figures embedded in the manuscript are served from here; images already on
 * the web are referenced at their own address.
 */

const CORS = { "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=3600, s-maxage=86400" };
const MANIFEST_HEADERS = { ...CORS, "content-type": 'application/ld+json;profile="http://iiif.io/api/presentation/3/context.json"' };

async function articleFigures(id: string) {
  const a = await db.article.findUnique({ where: { id }, select: { id: true, title: true, status: true, doi: true, galleyHtmlKey: true, journal: { select: { name: true } } } });
  if (!a || a.status !== "PUBLISHED") return null;
  const html = a.galleyHtmlKey ? (await getObject(a.galleyHtmlKey))?.toString("utf-8") ?? "" : "";
  const body = /<div class="article-body">([\s\S]*)<\/div>\s*<\/body>/.exec(html)?.[1] ?? "";
  return { a, figures: extractFigures(body) };
}

async function pieceImages(id: string) {
  const p = await db.magazinePiece.findUnique({ where: { id }, select: { id: true, title: true, dek: true, bodyHtml: true, heroImageKey: true, issue: { select: { status: true, title: true } } } });
  if (!p || p.issue.status !== "PUBLISHED") return null;
  return { p, figures: extractFigures(p.bodyHtml) };
}

/** Bytes and type for an image that lives on this site; null for images elsewhere on the web. */
async function localImage(src: string): Promise<{ buf: Buffer; mime: string } | null> {
  const data = decodeDataUri(src);
  if (data) return data;
  return null;
}

async function dims(buf: Buffer): Promise<{ width: number; height: number; format: string } | null> {
  try {
    const m = await sharp(buf).metadata();
    if (!m.width || !m.height) return null;
    return { width: m.width, height: m.height, format: `image/${m.format === "jpg" ? "jpeg" : m.format}` };
  } catch {
    return null;
  }
}

function image(buf: Buffer, mime: string) {
  return new NextResponse(new Uint8Array(buf), { headers: { ...CORS, "content-type": mime, "x-content-type-options": "nosniff" } });
}

export async function GET(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const [kind, id, what, n] = (await ctx.params).path;
  const origin = (req.nextUrl.origin || APP_BASE_URL).replace(/\/+$/, "");
  const notFound = () => NextResponse.json({ error: "Not found" }, { status: 404, headers: CORS });

  if (kind === "article") {
    const found = await articleFigures(id);
    if (!found) return notFound();
    const { a, figures } = found;
    if (what === "figure") {
      const f = figures[Number(n) - 1];
      if (!f) return notFound();
      const local = await localImage(f.src);
      if (local) return image(local.buf, local.mime);
      return /^https:\/\//i.test(f.src) ? NextResponse.redirect(f.src, 302) : notFound();
    }
    if (what !== "manifest") return notFound();
    const canvases: CanvasInput[] = [];
    for (const f of figures) {
      const local = await localImage(f.src);
      const d = local ? await dims(local.buf) : null;
      if (!d) continue; // images elsewhere on the web are left out: their size can't be read safely here
      canvases.push({ n: f.index, imageUrl: `${origin}/api/iiif/article/${a.id}/figure/${f.index}`, width: d.width, height: d.height, format: d.format, label: figureLabel(f) });
    }
    const publisher = a.journal?.name || "Eleventh Press International Publishing";
    return NextResponse.json(
      buildManifest({
        id: `${origin}/api/iiif/article/${a.id}/manifest`,
        label: a.title,
        summary: `Figures from “${a.title}”${a.doi ? ` (https://doi.org/${a.doi})` : ""}.`,
        homepage: `${origin}/article/${a.id}`,
        rights: "http://creativecommons.org/licenses/by/4.0/",
        requiredStatement: `${publisher}. Licensed under CC BY 4.0.`,
        provider: publisher,
        providerHomepage: origin,
        canvases,
      }),
      { headers: MANIFEST_HEADERS }
    );
  }

  if (kind === "magazine") {
    const found = await pieceImages(id);
    if (!found) return notFound();
    const { p, figures } = found;
    const hero = p.heroImageKey ? await getObject(p.heroImageKey).catch(() => null) : null;
    if (what === "image") {
      const k = Number(n);
      if (k === 0) {
        if (!hero) return notFound();
        const d = await dims(hero);
        return d ? image(hero, d.format) : notFound();
      }
      const f = figures[k - 1];
      if (!f) return notFound();
      const local = await localImage(f.src);
      if (local) return image(local.buf, local.mime);
      return /^https:\/\//i.test(f.src) ? NextResponse.redirect(f.src, 302) : notFound();
    }
    if (what !== "manifest") return notFound();
    const canvases: CanvasInput[] = [];
    if (hero) {
      const d = await dims(hero);
      if (d) canvases.push({ n: 0, imageUrl: `${origin}/api/iiif/magazine/${p.id}/image/0`, width: d.width, height: d.height, format: d.format, label: "Lead image" });
    }
    for (const f of figures) {
      const local = await localImage(f.src);
      const d = local ? await dims(local.buf) : null;
      if (d) canvases.push({ n: f.index, imageUrl: `${origin}/api/iiif/magazine/${p.id}/image/${f.index}`, width: d.width, height: d.height, format: d.format, label: figureLabel(f) });
    }
    return NextResponse.json(
      buildManifest({
        id: `${origin}/api/iiif/magazine/${p.id}/manifest`,
        label: p.title,
        ...(p.dek ? { summary: p.dek } : {}),
        homepage: `${origin}/magazines`,
        provider: "Eleventh Press International Publishing",
        providerHomepage: origin,
        canvases,
      }),
      { headers: MANIFEST_HEADERS }
    );
  }
  return notFound();
}
