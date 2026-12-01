/**
 * IIIF (International Image Interoperability Framework) support.
 *
 * What we publish: IIIF Presentation API 3.0 manifests for an article's
 * figures and a magazine piece's lead image, so any IIIF viewer (Mirador,
 * Universal Viewer, Theseus…) and aggregator can open them, plus a stable
 * address for each figure. What we don't: an IIIF Image API tile server; the
 * images are served whole and zoomed in the browser (OpenSeadragon).
 * Pure helpers; tested in iiif.test.ts.
 */

export interface Figure {
  index: number;
  src: string;
  alt: string;
  caption: string;
}

const RASTER = new Set(["image/png", "image/jpeg", "image/gif", "image/webp"]);

function attr(tag: string, name: string): string {
  const m = new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, "i").exec(tag);
  return (m?.[2] ?? m?.[3] ?? "").trim();
}

function text(html: string): string {
  return html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();
}

/** Every image in the article body, in order, with its caption when inside a <figure>. */
export function extractFigures(bodyHtml: string | null | undefined): Figure[] {
  if (!bodyHtml) return [];
  const out: Figure[] = [];
  const re = /<figure\b[^>]*>([\s\S]*?)<\/figure>|<img\b[^>]*>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(bodyHtml))) {
    const block = m[0];
    const imgs = block.startsWith("<img") || block.startsWith("<IMG") ? [block] : block.match(/<img\b[^>]*>/gi) ?? [];
    const caption = m[1] ? text(/<figcaption\b[^>]*>([\s\S]*?)<\/figcaption>/i.exec(m[1])?.[1] ?? "") : "";
    for (const tag of imgs) {
      const src = attr(tag, "src");
      if (!src) continue;
      out.push({ index: out.length + 1, src, alt: attr(tag, "alt"), caption });
    }
  }
  return out;
}

/** Decodes a base64 raster data: URI. SVG and anything else are refused (they could carry script). */
export function decodeDataUri(src: string): { buf: Buffer; mime: string } | null {
  const m = /^data:([a-z]+\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=\s]+)$/i.exec(src);
  if (!m || !RASTER.has(m[1].toLowerCase())) return null;
  const buf = Buffer.from(m[2].replace(/\s+/g, ""), "base64");
  return buf.length ? { buf, mime: m[1].toLowerCase() } : null;
}

export interface CanvasInput {
  n: number;
  imageUrl: string;
  width: number;
  height: number;
  format: string;
  label: string;
}

/** A IIIF Presentation 3.0 manifest. */
export function buildManifest(p: {
  id: string;
  label: string;
  summary?: string;
  homepage: string;
  rights?: string;
  requiredStatement?: string;
  provider: string;
  providerHomepage: string;
  canvases: CanvasInput[];
}) {
  return {
    "@context": "http://iiif.io/api/presentation/3/context.json",
    id: p.id,
    type: "Manifest",
    label: { en: [p.label] },
    ...(p.summary ? { summary: { en: [p.summary] } } : {}),
    ...(p.rights ? { rights: p.rights } : {}),
    ...(p.requiredStatement ? { requiredStatement: { label: { en: ["Attribution"] }, value: { en: [p.requiredStatement] } } } : {}),
    homepage: [{ id: p.homepage, type: "Text", label: { en: [p.label] }, format: "text/html" }],
    provider: [{ id: p.providerHomepage, type: "Agent", label: { en: [p.provider] }, homepage: [{ id: p.providerHomepage, type: "Text", label: { en: [p.provider] }, format: "text/html" }] }],
    items: p.canvases.map((c) => {
      const canvas = `${p.id.replace(/\/manifest$/, "")}/canvas/${c.n}`;
      return {
        id: canvas,
        type: "Canvas",
        label: { en: [c.label] },
        width: c.width,
        height: c.height,
        items: [
          {
            id: `${canvas}/page`,
            type: "AnnotationPage",
            items: [
              {
                id: `${canvas}/page/annotation`,
                type: "Annotation",
                motivation: "painting",
                body: { id: c.imageUrl, type: "Image", format: c.format, width: c.width, height: c.height },
                target: canvas,
              },
            ],
          },
        ],
      };
    }),
  };
}

/** "Figure 2: Model results" style label for a canvas. */
export function figureLabel(f: Figure): string {
  const t = (f.caption || f.alt).slice(0, 200);
  return t ? (/^(fig\.?|figure)\s*\d/i.test(t) ? t : `Figure ${f.index}: ${t}`) : `Figure ${f.index}`;
}
