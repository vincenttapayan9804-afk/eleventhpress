/**
 * Official PDF editions of the Academy policies
 * (/academy/policies/[slug]/pdf).
 *
 * Same PDFKit renderer and purple/gold house design as the Resources guide
 * PDFs (src/lib/guide-pdf.ts) and the certificates: pure JS with standard
 * fonts, so it runs on Vercel's serverless runtime with no native binaries.
 *
 * Page layout:
 * - Cover: masthead band, policy title and summary, document-control panel,
 *   who the policy applies to, the standards it is benchmarked against, the
 *   contents, and the publisher identity block with a QR code to the online
 *   edition.
 * - Body: the policy's sections (paragraphs, defined terms, provisions,
 *   numbered procedures and tables), the benchmarked standards table,
 *   governance, related policies and how to cite the policy.
 * - Every page: double hairline frame, faint diagonal watermark, running
 *   header (from page 2) and a footer with the document code and page count.
 *
 * Rendered from the same AcademyPolicy the web page renders, so the two
 * editions can't drift.
 */
import PDFDocument from "pdfkit";
import QRCode from "qrcode";
import { ISSN_PENDING_LABEL, JOURNAL_IDENTITY } from "@/lib/site";
import { pdfSafe } from "@/lib/provenance-certificate-pdf";
import {
  ACADEMY_POLICIES,
  ACADEMY_POLICY_FRAMEWORK as F,
  academyPolicyNextReview,
  academyPolicyPath,
  academyPolicyPdfPath,
  getAcademyPolicy,
  type AcademyPolicy,
  type PolicyTable,
} from "@/lib/academy-policies";
export { academyPolicyPdfPath };
import { PLATFORM_RESOURCE_BRAND, type ResourceBrand } from "@/lib/resources/tenant-brand";

const INK = "#241b3a";
const BODY = "#2e2742";
const MUTED = "#6b6478";
const RULE = "#e4dfee";
const TINT = "#f7f4fc";
const PURPLE = PLATFORM_RESOURCE_BRAND.primaryHex;
const PURPLE_DEEP = "#2a1458";
const GOLD = PLATFORM_RESOURCE_BRAND.accentHex;
const GOLD_DEEP = "#8a6a28";

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const M = 58;
const CW = PAGE_W - 2 * M;
const TOP = 74;
const BOTTOM_MARGIN = 76;
const BOTTOM_LIMIT = PAGE_H - BOTTOM_MARGIN;

const ACADEMY_NAME = "Eleventh Press International Open Learning Resource Center";

/** Document code, e.g. "EP-AP-01" for the first policy in the framework. */
export function academyPolicyCode(p: AcademyPolicy): string {
  const i = ACADEMY_POLICIES.findIndex((x) => x.slug === p.slug);
  return `EP-AP-${String(i + 1).padStart(2, "0")}`;
}

export function academyPolicyPdfFileName(p: AcademyPolicy): string {
  return `eleventh-press-${academyPolicyCode(p).toLowerCase()}-${p.slug}-v${F.version}.pdf`;
}

/** The citation printed at the end of the PDF. */
export function academyPolicyCitation(p: AcademyPolicy, baseUrl: string = PLATFORM_RESOURCE_BRAND.baseUrl): string {
  return `${JOURNAL_IDENTITY.name}. (${F.effectiveIso.slice(0, 4)}). ${p.title} (${academyPolicyCode(p)}, Version ${F.version}). ${ACADEMY_NAME}. ${baseUrl}${academyPolicyPath(p.slug)}`;
}

/** Relative column widths for a policy table: wider for wordier columns, never cramped. */
function columnWidths(table: PolicyTable, width: number): number[] {
  const n = table.head.length;
  const avg = table.head.map((h, c) => {
    const lens = table.rows.map((r) => (r[c] ?? "").length);
    return Math.max(h.length, lens.reduce((a, b) => a + b, 0) / Math.max(lens.length, 1));
  });
  const weights = avg.map((a) => Math.sqrt(Math.max(a, 8)));
  const total = weights.reduce((a, b) => a + b, 0);
  const min = Math.min(78, width / n);
  const raw = weights.map((w) => Math.max(min, (w / total) * width));
  const scale = width / raw.reduce((a, b) => a + b, 0);
  return raw.map((w) => w * scale);
}

/** The branded PDF edition of an Academy policy. */
export async function buildAcademyPolicyPdf(p: AcademyPolicy, brand: ResourceBrand = PLATFORM_RESOURCE_BRAND): Promise<Buffer> {
  const BASE = brand.baseUrl;
  const code = academyPolicyCode(p);
  const nextReview = academyPolicyNextReview(p);
  const J = { name: JOURNAL_IDENTITY.name, tagline: JOURNAL_IDENTITY.tagline, license: JOURNAL_IDENTITY.license, licenseUrl: JOURNAL_IDENTITY.licenseUrl };
  const host = BASE.replace(/^https?:\/\//, "");
  const issnLine = brand.issn ? `ISSN ${brand.issn} (Online)` : ISSN_PENDING_LABEL;
  const contactLine = [issnLine, brand.location, brand.email, host].filter(Boolean).join("  ·  ");
  const onlineUrl = `${BASE}${academyPolicyPath(p.slug)}`;
  const qr = await QRCode.toBuffer(onlineUrl, { errorCorrectionLevel: "M", margin: 1, width: 240, color: { dark: INK, light: "#ffffff" } });

  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      margins: { top: TOP, bottom: BOTTOM_MARGIN, left: M, right: M },
      bufferPages: true,
      info: {
        Title: pdfSafe(`${p.title} (${code}, Version ${F.version})`),
        Author: J.name,
        Subject: pdfSafe(p.summary),
        Keywords: pdfSafe(["Academy policy", p.short, ...p.standards.map((s) => s.name)].join(", ")),
        Creator: `${J.name} — ${F.owner}`,
      },
    });
    const chunks: Buffer[] = [];
    doc.on("data", (c: Buffer) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const t = (s: string) => pdfSafe(s);
    const newPage = () => {
      doc.addPage();
      doc.x = M;
      doc.y = TOP;
    };
    const ensure = (h: number) => {
      if (doc.y + h > BOTTOM_LIMIT) newPage();
    };
    const bodyFont = () => doc.font("Times-Roman").fontSize(10.6).fillColor(BODY);
    const paragraph = (text: string, gapAfter = 7) => {
      bodyFont();
      ensure(Math.min(doc.heightOfString(t(text), { width: CW, lineGap: 2.4 }), 40));
      doc.text(t(text), M, doc.y, { width: CW, align: "justify", lineGap: 2.4 });
      doc.y += gapAfter;
    };
    const bullet = (text: string) => {
      bodyFont();
      const h = doc.heightOfString(t(text), { width: CW - 18, lineGap: 2.2 });
      ensure(Math.min(h, 40) + 4);
      const y = doc.y;
      doc.save().rect(M + 3, y + 4.6, 3.6, 3.6).fill(GOLD).restore();
      bodyFont();
      doc.text(t(text), M + 18, y, { width: CW - 18, align: "left", lineGap: 2.2 });
      doc.y += 3.5;
    };
    let sectionNo = 0;
    const heading = (title: string, numbered = true) => {
      ensure(70);
      doc.y += 10;
      const y = doc.y;
      let tx = M;
      if (numbered) {
        sectionNo += 1;
        doc.font("Helvetica-Bold").fontSize(8.5).fillColor(GOLD_DEEP).text(String(sectionNo).padStart(2, "0"), M, y + 3, { lineBreak: false });
        tx = M + 22;
      }
      doc.font("Times-Bold").fontSize(14).fillColor(PURPLE).text(t(title), tx, y, { width: CW - (tx - M) });
      const ly = doc.y + 3;
      doc.moveTo(M, ly).lineTo(M + CW, ly).lineWidth(0.6).strokeColor(GOLD).stroke();
      doc.y = ly + 9;
      doc.x = M;
    };
    const label = (text: string, x: number, y: number, w: number, color = MUTED) =>
      doc.font("Helvetica-Bold").fontSize(6.4).fillColor(color).text(text.toUpperCase(), x, y, { width: w, characterSpacing: 1, lineBreak: false });
    const fit = (text: string, w: number, size = 8.4) => {
      doc.font("Helvetica").fontSize(size);
      if (doc.widthOfString(text) <= w) return text;
      let cut = text;
      while (cut.length > 4 && doc.widthOfString(`${cut}…`) > w) cut = cut.slice(0, -1);
      return `${cut.trimEnd()}…`;
    };

    // ── Cover ─────────────────────────────────────────────────────────
    const bandH = 300;
    doc.rect(0, 0, PAGE_W, bandH).fill(doc.linearGradient(0, 0, PAGE_W, bandH).stop(0, PURPLE_DEEP).stop(1, PURPLE));
    doc.rect(0, bandH, PAGE_W, 2.6).fill(GOLD);
    doc.save().opacity(0.14).lineWidth(0.8).strokeColor(GOLD);
    for (let r = 26; r <= 110; r += 14) doc.circle(PAGE_W - 70, 70, r).stroke();
    doc.restore();

    doc.font("Helvetica-Bold").fontSize(7.6).fillColor(GOLD).text(J.name.toUpperCase(), M, 46, { characterSpacing: 2.2, lineBreak: false });
    doc.font("Times-Italic").fontSize(9.4).fillColor("#d9cff0").text(ACADEMY_NAME, M, 60, { lineBreak: false });

    const badge = `ACADEMY POLICY  ·  ${code}`;
    doc.font("Helvetica-Bold").fontSize(7.4);
    const badgeW = doc.widthOfString(badge, { characterSpacing: 1 }) + 22;
    doc.roundedRect(M, 104, badgeW, 20, 3).lineWidth(0.8).strokeColor(GOLD).stroke();
    doc.fillColor(GOLD).text(badge, M + 11, 110.5, { characterSpacing: 1, lineBreak: false });

    doc.font("Times-Bold").fontSize(29).fillColor("#ffffff").text(t(p.title), M, 140, { width: CW - 30, lineGap: 2 });
    doc.moveDown(0.35);
    doc.font("Helvetica").fontSize(9.8).fillColor("#e4dcf5").text(t(p.summary), M, doc.y, { width: CW - 40, lineGap: 2 });
    doc.font("Helvetica-Bold").fontSize(7).fillColor(GOLD)
      .text(`VERSION ${F.version}  ·  EFFECTIVE ${F.effective.toUpperCase()}`, M, bandH - 30, { characterSpacing: 1.2, lineBreak: false });

    // Document control panel.
    const py = bandH + 26;
    doc.font("Helvetica-Bold").fontSize(7).fillColor(PURPLE).text("DOCUMENT CONTROL", M, py, { characterSpacing: 1.6, lineBreak: false });
    const rows: [string, string][] = [
      ["Document code", code],
      ["Version", `${F.version} (supersedes all earlier editions)`],
      ["Effective date", F.effective],
      ["Next scheduled review", `${nextReview} (every ${p.reviewMonths} months)`],
      ["Document owner", F.owner],
      ["Status", "Approved and in force"],
      ["Applies to", p.appliesTo.join(", ")],
      ["Licence", `${J.license} — free to share and adapt with attribution`],
    ];
    const colW = (CW - 18) / 2;
    let ry = py + 14;
    for (let i = 0; i < rows.length; i += 2) {
      const pair = rows.slice(i, i + 2);
      doc.font("Helvetica").fontSize(8.8);
      const h = Math.max(...pair.map(([, v]) => doc.heightOfString(t(v), { width: colW }))) + 17;
      pair.forEach(([k, v], j) => {
        const x = M + j * (colW + 18);
        label(k, x, ry, colW);
        doc.font("Helvetica").fontSize(8.8).fillColor(INK).text(t(v), x, ry + 9, { width: colW });
      });
      doc.moveTo(M, ry + h - 4).lineTo(M + CW, ry + h - 4).lineWidth(0.4).strokeColor(RULE).stroke();
      ry += h;
    }

    // Benchmarked against (short names as chips).
    const iy = PAGE_H - 200;
    ry += 10;
    doc.font("Helvetica-Bold").fontSize(7).fillColor(PURPLE).text("BENCHMARKED AGAINST", M, ry, { characterSpacing: 1.6, lineBreak: false });
    ry += 14;
    let cx = M;
    const chips = [...new Set(p.standards.map((s) => {
      const first = s.source.split(/[,;]/)[0].trim();
      return s.source.match(/\(([A-Z][^)]*)\)/)?.[1] ?? (/^\d/.test(first) ? s.name : first);
    }))];
    for (const c of chips) {
      const chip = fit(t(c), 220, 7.6);
      doc.font("Helvetica-Bold").fontSize(7.6);
      const w = doc.widthOfString(chip) + 16;
      if (cx + w > M + CW) {
        cx = M;
        ry += 20;
      }
      if (ry + 15 > iy - 20) break;
      doc.roundedRect(cx, ry, w, 15, 7.5).fillAndStroke(TINT, "#d8cdee");
      doc.font("Helvetica-Bold").fontSize(7.6).fillColor(PURPLE).text(chip, cx + 8, ry + 4.2, { lineBreak: false });
      cx += w + 6;
    }

    // Contents, numbered exactly as the body numbers them.
    const contents: [string, string][] = [
      ...p.sections.map((s) => s.title),
      "Benchmarked standards",
      "Governance of this policy",
    ].map((h, i) => [String(i + 1).padStart(2, "0"), h] as [string, string]);
    contents.push(["·", "Related policies and citation"]);
    const contentRows = Math.ceil(contents.length / 2);
    ry += 30;
    if (ry + 14 + contentRows * 12.5 < iy - 12) {
      doc.font("Helvetica-Bold").fontSize(7).fillColor(PURPLE).text("CONTENTS", M, ry, { characterSpacing: 1.6, lineBreak: false });
      ry += 14;
      contents.forEach(([num, c], i) => {
        const col = i < contentRows ? 0 : 1;
        const row = col === 0 ? i : i - contentRows;
        const x = M + col * (colW + 18);
        const y = ry + row * 12.5;
        doc.font("Helvetica-Bold").fontSize(7.2).fillColor(GOLD_DEEP).text(num, x, y + 0.8, { width: 16, lineBreak: false });
        doc.font("Helvetica").fontSize(8.4).fillColor(INK).text(fit(t(c), colW - 22), x + 18, y, { lineBreak: false });
      });
    }

    // Publisher identity block (bottom of cover).
    doc.roundedRect(M, iy, CW, 112, 6).fillAndStroke("#fbfaff", RULE);
    doc.rect(M, iy, 3, 112).fill(GOLD);
    doc.image(qr, M + CW - 96, iy + 12, { width: 86, height: 86 });
    const ix = M + 18;
    const iw = CW - 130;
    doc.font("Times-Bold").fontSize(12.5).fillColor(PURPLE).text(J.name, ix, iy + 14, { width: iw });
    doc.font("Helvetica").fontSize(8.2).fillColor(MUTED).text(ACADEMY_NAME, ix, doc.y + 1, { width: iw });
    const idLines = [issnLine, brand.location, [brand.email, host].filter(Boolean).join("  ·  ")].filter((l): l is string => !!l);
    doc.font("Helvetica").fontSize(8.2).fillColor(INK);
    let ly = doc.y + 7;
    for (const line of idLines) {
      doc.text(line, ix, ly, { width: iw, lineBreak: false });
      ly += 12;
    }
    doc.font("Helvetica-Oblique").fontSize(7).fillColor(MUTED)
      .text("Scan for the current online edition", M + CW - 110, iy + 100, { width: 114, align: "center", lineBreak: false });

    // ── Body ──────────────────────────────────────────────────────────
    newPage();

    const table = (tb: PolicyTable) => {
      const widths = columnWidths(tb, CW);
      const xs = widths.map((_, i) => M + widths.slice(0, i).reduce((a, b) => a + b, 0));
      const header = () => {
        doc.font("Helvetica-Bold").fontSize(6.4);
        const hh = Math.max(...tb.head.map((h, i) => doc.heightOfString(h.toUpperCase(), { width: widths[i] - 12, characterSpacing: 1 }))) + 12;
        const y = doc.y;
        doc.rect(M, y, CW, hh).fill(PURPLE);
        tb.head.forEach((h, i) =>
          doc.font("Helvetica-Bold").fontSize(6.4).fillColor("#ffffff").text(t(h).toUpperCase(), xs[i] + 6, y + 6, { width: widths[i] - 12, characterSpacing: 1 })
        );
        doc.y = y + hh;
      };
      ensure(70);
      doc.font("Helvetica-Bold").fontSize(7).fillColor(GOLD_DEEP).text(t(tb.caption).toUpperCase(), M, doc.y, { width: CW, characterSpacing: 1.2 });
      doc.y += 5;
      header();
      tb.rows.forEach((r, ri) => {
        const cellFont = (c: number) => (c === 0 ? doc.font("Helvetica-Bold").fontSize(8.4) : doc.font("Times-Roman").fontSize(9.4));
        const h = Math.max(...r.map((cell, c) => { cellFont(c); return doc.heightOfString(t(cell), { width: widths[c] - 12, lineGap: 1 }); })) + 12;
        if (doc.y + h > BOTTOM_LIMIT) {
          newPage();
          header();
        }
        const y = doc.y;
        doc.rect(M, y, CW, h).fill(ri % 2 === 0 ? "#ffffff" : TINT);
        r.forEach((cell, c) => {
          cellFont(c);
          doc.fillColor(c === 0 ? INK : BODY).text(t(cell), xs[c] + 6, y + 6, { width: widths[c] - 12, lineGap: 1 });
        });
        doc.moveTo(M, y + h).lineTo(M + CW, y + h).lineWidth(0.4).strokeColor(RULE).stroke();
        doc.y = y + h;
      });
      doc.rect(M, doc.y, CW, 1.4).fill(GOLD);
      doc.y += 10;
      doc.x = M;
    };

    for (const s of p.sections) {
      heading(s.title);
      s.body?.forEach((b) => paragraph(b));
      if (s.terms) {
        for (const term of s.terms) {
          doc.font("Times-Roman").fontSize(10.2);
          const h = doc.heightOfString(t(term.meaning), { width: CW - 128, lineGap: 2 });
          doc.font("Helvetica-Bold").fontSize(8.6);
          const th = doc.heightOfString(t(term.term), { width: 108 });
          const rh = Math.max(h, th) + 10;
          ensure(Math.min(rh, 60));
          const y = doc.y;
          doc.rect(M, y, 2, rh - 4).fill(GOLD);
          doc.font("Helvetica-Bold").fontSize(8.6).fillColor(PURPLE).text(t(term.term), M + 10, y + 1, { width: 108 });
          doc.font("Times-Roman").fontSize(10.2).fillColor(BODY).text(t(term.meaning), M + 128, y, { width: CW - 128, lineGap: 2 });
          doc.y = Math.max(doc.y, y + rh - 4) + 4;
          doc.x = M;
        }
        doc.y += 4;
      }
      if (s.points) {
        s.points.forEach((pt) => bullet(pt));
        doc.y += 4;
      }
      if (s.steps) {
        s.steps.forEach((st, i) => {
          doc.font("Helvetica-Bold").fontSize(9.4);
          const h1 = doc.heightOfString(t(st.title), { width: CW - 40 });
          doc.font("Times-Roman").fontSize(10.2);
          const h2 = doc.heightOfString(t(st.text), { width: CW - 40, lineGap: 2 });
          const h = h1 + h2 + 16;
          ensure(Math.min(h, 80));
          const y = doc.y;
          doc.rect(M, y, CW, h).fill(i % 2 === 0 ? TINT : "#ffffff");
          doc.circle(M + 14, y + 14, 8).fill(PURPLE);
          doc.font("Helvetica-Bold").fontSize(7.6).fillColor("#ffffff").text(String(i + 1), M + 6, y + 10.6, { width: 16, align: "center", lineBreak: false });
          doc.font("Helvetica-Bold").fontSize(9.4).fillColor(INK).text(t(st.title), M + 32, y + 7, { width: CW - 40 });
          doc.font("Times-Roman").fontSize(10.2).fillColor(BODY).text(t(st.text), M + 32, doc.y + 2, { width: CW - 40, lineGap: 2 });
          doc.y = Math.max(doc.y + 6, y + h);
          doc.x = M;
        });
        doc.rect(M, doc.y, CW, 1.4).fill(GOLD);
        doc.y += 10;
      }
      if (s.table) table(s.table);
      s.after?.forEach((a) => paragraph(a));
    }

    // Benchmarked standards table.
    heading("Benchmarked standards");
    paragraph(F.alignmentNote, 9);
    const c1 = 190;
    const c2 = CW - c1;
    const stdHeader = () => {
      const y = doc.y;
      doc.rect(M, y, CW, 18).fill(PURPLE);
      label("Standard and issuing body", M + 7, y + 6, c1 - 10, "#ffffff");
      label("How this policy applies it", M + c1 + 5, y + 6, c2 - 10, "#ffffff");
      doc.y = y + 18;
    };
    ensure(60);
    stdHeader();
    p.standards.forEach((s, i) => {
      doc.font("Helvetica-Bold").fontSize(8.4);
      const h1 = doc.heightOfString(t(s.name), { width: c1 - 12 });
      doc.font("Helvetica").fontSize(7.6);
      const h1b = doc.heightOfString(t(s.source), { width: c1 - 12 });
      doc.font("Times-Roman").fontSize(9.4);
      const h2 = doc.heightOfString(t(s.use), { width: c2 - 12, lineGap: 1 });
      const h = Math.max(h1 + h1b + 3, h2) + 12;
      if (doc.y + h > BOTTOM_LIMIT) {
        newPage();
        stdHeader();
      }
      const y = doc.y;
      doc.rect(M, y, CW, h).fill(i % 2 === 0 ? "#ffffff" : TINT);
      doc.font("Helvetica-Bold").fontSize(8.4).fillColor(INK).text(t(s.name), M + 7, y + 6, { width: c1 - 12 });
      doc.font("Helvetica").fontSize(7.6).fillColor(MUTED).text(t(s.source), M + 7, doc.y + 2, { width: c1 - 12 });
      doc.font("Times-Roman").fontSize(9.4).fillColor(BODY).text(t(s.use), M + c1 + 5, y + 6, { width: c2 - 12, lineGap: 1 });
      doc.moveTo(M, y + h).lineTo(M + CW, y + h).lineWidth(0.4).strokeColor(RULE).stroke();
      doc.y = y + h;
    });
    doc.rect(M, doc.y, CW, 1.4).fill(GOLD);
    doc.y += 10;
    doc.x = M;

    // Governance.
    heading("Governance of this policy");
    for (const g of F.governance) {
      doc.font("Times-Bold").fontSize(10.8);
      ensure(doc.heightOfString(t(g.title), { width: CW }) + 30);
      doc.fillColor(INK).text(t(g.title), M, doc.y, { width: CW });
      doc.y += 2;
      paragraph(g.text, 8);
    }
    paragraph(`Questions about this policy, or reports made under it, go to the Academy through the contact form at ${BASE}/contact (topic: ${p.contactLabel}).`, 4);

    // Related policies and citation.
    heading("Related policies and how to cite this policy", false);
    const related = p.related.map(getAcademyPolicy).filter((x): x is AcademyPolicy => !!x);
    for (const r of related) {
      ensure(30);
      const y = doc.y;
      doc.save().rect(M + 3, y + 4.6, 3.6, 3.6).fill(GOLD).restore();
      doc.font("Times-Bold").fontSize(10.4).fillColor(INK).text(t(`${academyPolicyCode(r)} — ${r.title}`), M + 18, y, { width: CW - 18 });
      const url = `${BASE}${academyPolicyPath(r.slug)}`;
      doc.font("Helvetica").fontSize(7.8).fillColor(PURPLE).text(url, M + 18, doc.y + 1, { width: CW - 18, link: url });
      doc.y += 5;
    }
    doc.y += 6;
    const cite = t(academyPolicyCitation(p, BASE));
    doc.font("Times-Roman").fontSize(10);
    const chh = doc.heightOfString(cite, { width: CW - 28, lineGap: 1.5 }) + 20;
    ensure(chh + 60);
    const cy = doc.y;
    doc.rect(M, cy, CW, chh).fill(TINT);
    doc.rect(M, cy, 2.5, chh).fill(GOLD);
    doc.font("Times-Roman").fontSize(10).fillColor(INK).text(cite, M + 16, cy + 10, { width: CW - 28, lineGap: 1.5 });
    doc.y = cy + chh + 10;
    doc.font("Helvetica").fontSize(7.8).fillColor(MUTED).text(
      t(
        `This PDF is the official printable edition of ${code}, Version ${F.version}. The online edition at ${onlineUrl} is authoritative and is updated whenever the policy is revised.${brand.email ? ` General enquiries: ${brand.email}.` : ""} © ${F.effectiveIso.slice(0, 4)} ${J.name}. Licensed under ${J.license} (${J.licenseUrl}).`
      ),
      M,
      doc.y,
      { width: CW, lineGap: 1 }
    );

    // ── Per-page chrome ───────────────────────────────────────────────
    const range = doc.bufferedPageRange();
    for (let i = range.start; i < range.start + range.count; i++) {
      doc.switchToPage(i);
      const savedBottom = doc.page.margins.bottom;
      doc.page.margins.bottom = 0;
      const pageNo = i - range.start + 1;

      doc.save().lineWidth(0.7).strokeColor(GOLD).rect(16, 16, PAGE_W - 32, PAGE_H - 32).stroke();
      doc.lineWidth(0.3).strokeColor(GOLD).rect(20, 20, PAGE_W - 40, PAGE_H - 40).stroke().restore();

      if (pageNo > 1) {
        doc.save();
        doc.rotate(-54, { origin: [PAGE_W / 2, PAGE_H / 2] });
        doc.font("Helvetica-Bold").fontSize(26).fillColor(PURPLE).fillOpacity(0.045);
        const wm = J.name;
        const wmW = doc.widthOfString(wm, { characterSpacing: 1 });
        doc.text(wm, PAGE_W / 2 - wmW / 2, PAGE_H / 2 - 14, { lineBreak: false, characterSpacing: 1 });
        doc.restore();

        doc.font("Helvetica-Bold").fontSize(6.5).fillColor(GOLD_DEEP)
          .text(t(`ACADEMY POLICY  ·  ${p.title.toUpperCase()}`), M, 38, { width: CW - 90, characterSpacing: 1.2, lineBreak: false });
        doc.font("Helvetica").fontSize(7).fillColor(MUTED).text(`${code}  ·  v${F.version}`, M, 38, { width: CW, align: "right", lineBreak: false });
        doc.moveTo(M, 51).lineTo(M + CW, 51).lineWidth(0.5).strokeColor(RULE).stroke();
      }

      const fy = PAGE_H - 52;
      doc.moveTo(M, fy).lineTo(M + CW, fy).lineWidth(0.5).strokeColor(GOLD).stroke();
      doc.font("Helvetica-Bold").fontSize(6.6).fillColor(PURPLE)
        .text(`${J.name.toUpperCase()}  ·  ${code}  ·  VERSION ${F.version}`, M, fy + 7, { characterSpacing: 0.8, lineBreak: false });
      doc.font("Helvetica").fontSize(6.8).fillColor(MUTED).text(`Page ${pageNo} of ${range.count}`, M, fy + 7, { width: CW, align: "right", lineBreak: false });
      doc.font("Helvetica").fontSize(6.4).fillColor(MUTED).text(contactLine, M, fy + 17, { width: CW, lineBreak: false });

      doc.page.margins.bottom = savedBottom;
    }

    doc.end();
  });
}
