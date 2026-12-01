import { unzip } from "./zip-writer";

/**
 * Automated accessibility checks for the EPUBs we produce, against the
 * requirements of EPUB Accessibility 1.1 that a program can verify:
 * discovery metadata, navigation, language, titles, heading order, text
 * alternatives, table headers and link text. It is not DAISY Ace and not a
 * human review: the published report says so. Runs on every book and
 * magazine EPUB when it is produced (src/lib/book-production.ts).
 */

export interface A11yCheck {
  id: string;
  label: string;
  ok: boolean;
  detail?: string;
}

export interface A11yReport {
  standard: string;
  method: string;
  checkedAt: string;
  passed: boolean;
  checks: A11yCheck[];
}

const STANDARD = "EPUB Accessibility 1.1 (WCAG 2.2 Level AA): automated checks";
const METHOD = "Automated checks run by Eleventh Press when the EPUB is produced. Not a DAISY Ace report and not a manual review.";

function metas(opf: string, property: string): string[] {
  const re = new RegExp(`<meta\\b[^>]*property="${property.replace(":", "\\:")}"[^>]*>([\\s\\S]*?)</meta>`, "gi");
  const out: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(opf))) out.push(m[1].trim());
  return out;
}

/** Problems in one XHTML content document (pure; also used before writing the conformance claim). */
export function documentProblems(name: string, xhtml: string): string[] {
  const p: string[] = [];
  if (!/<html\b[^>]*\b(xml:)?lang="[a-z]{2,3}(-[A-Za-z0-9-]+)?"/i.test(xhtml)) p.push(`${name}: no language on <html>`);
  const title = /<title>([\s\S]*?)<\/title>/i.exec(xhtml)?.[1]?.trim();
  if (!title) p.push(`${name}: no <title>`);
  const levels = [...xhtml.matchAll(/<h([1-6])\b/gi)].map((m) => Number(m[1]));
  if (!levels.length) p.push(`${name}: no headings`);
  for (let i = 1; i < levels.length; i++) if (levels[i] > levels[i - 1] + 1) {
    p.push(`${name}: heading level jumps from h${levels[i - 1]} to h${levels[i]}`);
    break;
  }
  const imgs = xhtml.match(/<img\b[^>]*>/gi) ?? [];
  const noAlt = imgs.filter((t) => !/\balt\s*=\s*("[^"]*"|'[^']*')/i.test(t)).length;
  const emptyAlt = imgs.filter((t) => /\balt\s*=\s*(""|'')/i.test(t) && !/role\s*=\s*"presentation"/i.test(t)).length;
  if (noAlt) p.push(`${name}: ${noAlt} image(s) without alt text`);
  if (emptyAlt) p.push(`${name}: ${emptyAlt} image(s) with empty alt text`);
  for (const table of xhtml.match(/<table\b[\s\S]*?<\/table>/gi) ?? []) {
    if (!/<th\b/i.test(table)) {
      p.push(`${name}: a table has no header cells (<th>)`);
      break;
    }
  }
  const emptyLinks = [...xhtml.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/gi)].filter((m) => !m[1].replace(/<img\b[^>]*alt="([^"]+)"[^>]*>/gi, "$1").replace(/<[^>]+>/g, "").trim() && !/aria-label="[^"]+"/i.test(m[0])).length;
  if (emptyLinks) p.push(`${name}: ${emptyLinks} link(s) without text`);
  return p;
}

/** Checks a finished EPUB. Never throws: an unreadable file is reported as a failed check. */
export function checkEpub(buf: Buffer, now = new Date()): A11yReport {
  const checks: A11yCheck[] = [];
  const add = (id: string, label: string, problems: string[]) => checks.push({ id, label, ok: problems.length === 0, ...(problems.length ? { detail: problems.slice(0, 8).join("; ") + (problems.length > 8 ? ` (+${problems.length - 8} more)` : "") } : {}) });
  let files: Map<string, string>;
  try {
    files = new Map(unzip(buf).map((e) => [e.name, e.data.toString("utf-8")]));
  } catch (e) {
    return { standard: STANDARD, method: METHOD, checkedAt: now.toISOString(), passed: false, checks: [{ id: "package", label: "EPUB can be opened", ok: false, detail: e instanceof Error ? e.message : "unreadable" }] };
  }
  const containerPath = /full-path="([^"]+)"/.exec(files.get("META-INF/container.xml") ?? "")?.[1];
  const opf = containerPath ? files.get(containerPath) ?? "" : "";
  add("package", "EPUB package can be read", opf ? [] : ["no package document (OPF)"]);
  const base = containerPath?.includes("/") ? containerPath.slice(0, containerPath.lastIndexOf("/") + 1) : "";

  const meta: string[] = [];
  for (const prop of ["schema:accessMode", "schema:accessModeSufficient", "schema:accessibilityFeature", "schema:accessibilityHazard", "schema:accessibilitySummary"]) {
    if (!metas(opf, prop).length) meta.push(`missing ${prop}`);
  }
  add("metadata", "Accessibility metadata (access modes, features, hazards, summary)", meta);
  add("language", "Publication language declared", /<dc:language>\s*[a-z]{2,3}(-[A-Za-z0-9-]+)?\s*<\/dc:language>/i.test(opf) ? [] : ["no dc:language"]);

  const navHref = /<item\b[^>]*properties="[^"]*\bnav\b[^"]*"[^>]*href="([^"]+)"/i.exec(opf)?.[1] ?? /<item\b[^>]*href="([^"]+)"[^>]*properties="[^"]*\bnav\b/i.exec(opf)?.[1];
  const nav = navHref ? files.get(base + navHref) ?? "" : "";
  add("navigation", "Navigable table of contents", nav && /epub:type="toc"/i.test(nav) && /<a\b[^>]*href=/i.test(nav) ? [] : ["no navigation document with a table of contents"]);

  const spine = [...opf.matchAll(/<itemref\b[^>]*idref="([^"]+)"/gi)].map((m) => m[1]);
  const hrefOf = (id: string) => new RegExp(`<item\\b[^>]*id="${id}"[^>]*href="([^"]+)"|<item\\b[^>]*href="([^"]+)"[^>]*id="${id}"`, "i").exec(opf);
  const docs = spine.map((id) => {
    const m = hrefOf(id);
    const href = m?.[1] ?? m?.[2];
    return href ? { name: href, xhtml: files.get(base + href) ?? "" } : null;
  }).filter((d): d is { name: string; xhtml: string } => !!d && !!d.xhtml);
  add("reading-order", "Reading order defined", docs.length ? [] : ["the spine lists no readable documents"]);

  const per = docs.flatMap((d) => documentProblems(d.name, d.xhtml));
  const pick = (re: RegExp) => per.filter((x) => re.test(x));
  add("doc-language", "Every document declares its language", pick(/language/));
  add("titles", "Every document has a title", pick(/<title>/));
  add("headings", "Headings present and in order", pick(/heading/));
  add("alt-text", "Every image has a text alternative", pick(/alt text/));
  add("tables", "Tables have header cells", pick(/table/));
  add("links", "Links have text", pick(/link\(s\)/));
  add("hazards", "No flashing, motion or sound hazards declared", metas(opf, "schema:accessibilityHazard").some((h) => /^(none|noFlashingHazard|noMotionSimulationHazard|noSoundHazard)$/.test(h)) ? [] : ["hazards not declared as none"]);

  return { standard: STANDARD, method: METHOD, checkedAt: now.toISOString(), passed: checks.every((c) => c.ok), checks };
}
