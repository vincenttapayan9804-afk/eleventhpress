import { describe, expect, test } from "bun:test";
import { buildEpub } from "./epub-builder";
import { checkEpub, documentProblems } from "./epub-a11y-check";
import { buildZip } from "./zip-writer";

const book = { id: "b1", title: "Open Methods", authors: ["Ana Cruz"], publisher: "Eleventh Press" };

describe("EPUB accessibility checks", () => {
  test("a well-formed book passes every check", () => {
    const epub = buildEpub(book, [
      { title: "Introduction", html: "<p>Text.</p><h2>Background</h2><p>More.</p>" },
      { title: "Results", html: '<figure><img src="x.png" alt="Bar chart of results"/></figure><table><tr><th>A</th></tr><tr><td>1</td></tr></table><p><a href="https://x.org">Source</a></p>' },
    ]);
    const r = checkEpub(epub);
    expect(r.checks.filter((c) => !c.ok)).toEqual([]);
    expect(r.passed).toBe(true);
    expect(r.method).toContain("Not a DAISY Ace report");
  });
  test("missing alt text, skipped headings and header-less tables are reported", () => {
    const epub = buildEpub(book, [{ title: "Ch", html: '<img src="a.png"/><h4>Deep</h4><table><tr><td>1</td></tr></table><a href="https://x.org"></a>' }]);
    const r = checkEpub(epub);
    const failed = Object.fromEntries(r.checks.filter((c) => !c.ok).map((c) => [c.id, c.detail]));
    expect(Object.keys(failed).sort()).toEqual(["alt-text", "headings", "links", "tables"]);
    expect(r.passed).toBe(false);
  });
  test("an unreadable or incomplete file fails instead of throwing", () => {
    expect(checkEpub(Buffer.from("not a zip")).passed).toBe(false);
    const r = checkEpub(buildZip([{ name: "mimetype", data: Buffer.from("application/epub+zip") }]));
    expect(r.passed).toBe(false);
    expect(r.checks.find((c) => c.id === "package")?.ok).toBe(false);
  });
  test("document checks", () => {
    expect(documentProblems("c.xhtml", '<html lang="en"><head><title>T</title></head><body><h1>T</h1><img alt="x" src="a"/></body></html>')).toEqual([]);
    expect(documentProblems("c.xhtml", "<html><head></head><body><p>x</p></body></html>")).toEqual(["c.xhtml: no language on <html>", "c.xhtml: no <title>", "c.xhtml: no headings"]);
  });
});
