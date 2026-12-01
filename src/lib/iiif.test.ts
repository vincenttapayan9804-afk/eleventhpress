import { describe, expect, test } from "bun:test";
import { buildManifest, decodeDataUri, extractFigures, figureLabel } from "./iiif";

const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

describe("figures in an article body", () => {
  test("finds images with their captions, in order", () => {
    const html = `<p>x</p><figure><img src="data:image/png;base64,${PNG}" alt="a chart"><figcaption>Figure 1. Growth &amp; decline</figcaption></figure><p><img src='https://ex.org/b.jpg' alt="photo"></p><img alt="no src">`;
    const f = extractFigures(html);
    expect(f.map((x) => [x.index, x.caption, x.alt])).toEqual([[1, "Figure 1. Growth & decline", "a chart"], [2, "", "photo"]]);
    expect(f[1].src).toBe("https://ex.org/b.jpg");
    expect(extractFigures(null)).toEqual([]);
  });
  test("labels", () => {
    expect(figureLabel({ index: 3, src: "", alt: "Map of sites", caption: "" })).toBe("Figure 3: Map of sites");
    expect(figureLabel({ index: 1, src: "", alt: "", caption: "Figure 1. Results" })).toBe("Figure 1. Results");
    expect(figureLabel({ index: 2, src: "", alt: "", caption: "" })).toBe("Figure 2");
  });
});

describe("embedded images", () => {
  test("raster data URIs decode; SVG and others are refused", () => {
    expect(decodeDataUri(`data:image/png;base64,${PNG}`)?.mime).toBe("image/png");
    expect(decodeDataUri("data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=")).toBeNull();
    expect(decodeDataUri("data:text/html;base64,PGI+")).toBeNull();
    expect(decodeDataUri("https://ex.org/a.png")).toBeNull();
  });
});

describe("IIIF Presentation 3.0 manifest", () => {
  test("has the required structure", () => {
    const m = buildManifest({ id: "https://s/api/iiif/article/a1/manifest", label: "T", homepage: "https://s/article/a1", provider: "P", providerHomepage: "https://s", canvases: [{ n: 1, imageUrl: "https://s/api/iiif/article/a1/figure/1", width: 800, height: 600, format: "image/png", label: "Figure 1" }] });
    expect(m["@context"]).toBe("http://iiif.io/api/presentation/3/context.json");
    expect(m.type).toBe("Manifest");
    const c = m.items[0];
    expect(c).toMatchObject({ id: "https://s/api/iiif/article/a1/canvas/1", type: "Canvas", width: 800, height: 600 });
    const anno = c.items[0].items[0];
    expect(anno).toMatchObject({ type: "Annotation", motivation: "painting", target: c.id, body: { type: "Image", format: "image/png", width: 800 } });
  });
});
