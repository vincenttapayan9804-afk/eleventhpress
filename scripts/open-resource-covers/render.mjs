// Renders Eleventh Press display covers for Open Resources titles whose
// original covers may not be reproduced (coverKind "tile" in src/lib/open-resources.ts).
//
// Usage: node scripts/open-resource-covers/render.mjs scripts/open-resource-covers/covers.json <outdir> [slug...]
//
// Artwork: put each public-domain image named in covers.json ("art") at img/<key>.jpg
// next to covers.json; the Wikimedia Commons source of each is the coverArt.sourceUrl
// in open-resources.ts (download the 1280px thumbnail). "svg" layouts use the original
// Eleventh Press artwork in art/. PNGs are written at 1280x1666; export them to
// public/open-resources/covers/<slug>.webp at 960x1250, WebP quality 84.
import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const [, , cfgPath, outDir, ...only] = process.argv;
const cfg = JSON.parse(fs.readFileSync(cfgPath, "utf8"));
const here = path.dirname(cfgPath);

const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const img = (key) => {
  const p = path.join(here, "img", `${key}.jpg`);
  return `data:image/jpeg;base64,${fs.readFileSync(p).toString("base64")}`;
};

const FONTS = `<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;1,500&family=Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,600;1,9..144,400&family=Inter:wght@400;500;600&display=block" rel="stylesheet">`;

function base(c) {
  return `
  :root{--ink:${c.ink};--paper:${c.paper};--accent:${c.accent};--band:${c.band ?? c.paper}}
  *{box-sizing:border-box;margin:0;padding:0}
  html,body{width:640px;height:833px;overflow:hidden;background:var(--paper)}
  .cover{position:relative;width:640px;height:833px;overflow:hidden;background:var(--paper);color:var(--ink);font-family:Inter,sans-serif}
  .eyebrow{font:600 10.5px/1 Inter;letter-spacing:.32em;text-transform:uppercase;color:var(--accent)}
  .title{font-family:Fraunces,serif;font-weight:600;font-optical-sizing:auto;letter-spacing:-.012em;line-height:1.02}
  .sub{font-family:"Cormorant Garamond",serif;font-style:italic;font-weight:500;line-height:1.18}
  .by{font:500 12.5px/1.45 Inter;letter-spacing:.02em}
  .pub{font:600 9.5px/1.3 Inter;letter-spacing:.26em;text-transform:uppercase}
  .rule{height:1px;background:var(--accent);opacity:.85}
  .mark{display:flex;align-items:center;gap:8px}
  .mark i{display:block;width:18px;height:18px;border:1.2px solid var(--accent);border-radius:50%;position:relative}
  .mark i:after{content:"XI";position:absolute;inset:0;display:grid;place-items:center;font:600 7px/1 Fraunces;color:var(--accent);letter-spacing:.02em}
  .foot{position:absolute;left:0;right:0;bottom:14px;text-align:center;font:400 7.5px/1.3 Inter;letter-spacing:.04em;opacity:.62}
  .art{position:absolute;background-size:cover;background-repeat:no-repeat}
  .grain:after{content:"";position:absolute;inset:0;pointer-events:none;opacity:.10;mix-blend-mode:multiply;
    background-image:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='200' height='200'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .55 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>")}
  `;
}

const titleSize = (c, big = 46) => c.titleSize ?? big;
const footer = (c) => `<div class="foot" style="color:${c.footInk ?? "var(--ink)"}">Eleventh Press display cover · original cover not reproduced · Art: ${esc(c.artCredit)}</div>`;
const mark = (c, label = "Eleventh Press · Open Library") => `<div class="mark"><i></i><span class="eyebrow" style="letter-spacing:.28em">${label}</span></div>`;

// ---------- Layouts ----------
const layouts = {
  // Art fills the upper field; a solid band carries the type.
  gallery(c) {
    const split = c.split ?? 0.56;
    const h = Math.round(833 * split);
    return `<div class="cover grain">
      <div class="art" style="left:0;top:0;width:640px;height:${h}px;background-image:url(${img(c.art)});background-position:${c.pos ?? "center"};filter:${c.filter ?? "none"}"></div>
      <div style="position:absolute;left:0;top:0;width:640px;height:${h}px;background:${c.tint ?? "transparent"};mix-blend-mode:${c.blend ?? "normal"}"></div>
      <div style="position:absolute;left:0;top:${h - 120}px;width:640px;height:120px;background:linear-gradient(to bottom,transparent,var(--band))"></div>
      <div style="position:absolute;left:0;top:0;width:640px;height:150px;background:linear-gradient(to bottom,rgba(0,0,0,.62),rgba(0,0,0,0))"></div>
      <div style="position:absolute;left:44px;top:34px">${mark(c)}</div>
      <div style="position:absolute;left:0;right:0;top:${h}px;bottom:0;background:var(--band)"></div>
      <div style="position:absolute;left:52px;right:52px;top:${h + 6}px">
        <div class="eyebrow" style="margin-bottom:16px">${esc(c.eyebrow)}</div>
        <div class="title" style="font-size:${titleSize(c, 44)}px">${c.titleHtml ?? esc(c.title)}</div>
        ${c.subtitle ? `<div class="sub" style="font-size:${c.subSize ?? 21}px;margin-top:12px;opacity:.86">${esc(c.subtitle)}</div>` : ""}
      </div>
      <div style="position:absolute;left:52px;right:52px;bottom:44px">
        <div class="rule" style="width:56px;margin-bottom:14px"></div>
        <div class="by">${esc(c.by)}</div>
        <div class="pub" style="margin-top:8px;opacity:.7">${esc(c.pub)}</div>
      </div>
      ${footer(c)}</div>`;
  },

  // Museum-catalogue plate: art mounted on paper, centred type.
  plate(c) {
    const aw = c.plateW ?? 420, ah = c.plateH ?? 330, top = c.plateTop ?? 300;
    return `<div class="cover grain">
      <div style="position:absolute;inset:22px;border:1px solid var(--accent);opacity:.55"></div>
      <div style="position:absolute;inset:27px;border:.5px solid var(--accent);opacity:.35"></div>
      <div style="position:absolute;left:0;right:0;top:56px;display:flex;justify-content:center">${mark(c)}</div>
      <div style="position:absolute;left:64px;right:64px;top:96px;text-align:center">
        <div class="eyebrow" style="margin-bottom:14px;opacity:.9">${esc(c.eyebrow)}</div>
        <div class="title" style="font-size:${titleSize(c, 40)}px">${c.titleHtml ?? esc(c.title)}</div>
        ${c.subtitle ? `<div class="sub" style="font-size:${c.subSize ?? 19}px;margin-top:10px;opacity:.85">${esc(c.subtitle)}</div>` : ""}
      </div>
      <div style="position:absolute;left:${(640 - aw) / 2}px;top:${top}px;width:${aw}px;height:${ah}px;padding:${c.mat ?? 0}px;background:${c.matColor ?? "transparent"};box-shadow:0 18px 40px -18px rgba(0,0,0,.45)">
        <div class="art" style="position:relative;width:100%;height:100%;background-image:url(${img(c.art)});background-position:${c.pos ?? "center"};filter:${c.filter ?? "none"}"></div>
      </div>
      <div style="position:absolute;left:64px;right:64px;bottom:58px;text-align:center">
        <div class="by">${esc(c.by)}</div>
        <div class="rule" style="width:40px;margin:12px auto"></div>
        <div class="pub" style="opacity:.72">${esc(c.pub)}</div>
      </div>
      ${footer(c)}</div>`;
  },

  // Full-bleed image, darkened toward the foot; type set over it.
  bleed(c) {
    return `<div class="cover">
      <div class="art" style="inset:0;background-image:url(${img(c.art)});background-position:${c.pos ?? "center"};background-size:${c.size ?? "cover"};filter:${c.filter ?? "none"}"></div>
      ${c.tint ? `<div style="position:absolute;inset:0;background:${c.tint};mix-blend-mode:${c.blend ?? "multiply"}"></div>` : ""}
      <div style="position:absolute;inset:0;background:linear-gradient(to bottom,rgba(0,0,0,${c.topShade ?? 0.45}) 0%,rgba(0,0,0,0) 26%,rgba(0,0,0,0) 40%,${c.shade ?? "rgba(6,8,20,.92)"} 74%)"></div>
      <div style="position:absolute;inset:22px;border:1px solid var(--accent);opacity:.45"></div>
      <div style="position:absolute;left:48px;top:46px">${mark(c)}</div>
      <div style="position:absolute;left:52px;right:52px;bottom:${c.textBottom ?? 64}px">
        <div class="eyebrow" style="margin-bottom:16px">${esc(c.eyebrow)}</div>
        <div class="title" style="font-size:${titleSize(c, 48)}px;text-shadow:0 2px 18px rgba(0,0,0,.35)">${c.titleHtml ?? esc(c.title)}</div>
        ${c.subtitle ? `<div class="sub" style="font-size:${c.subSize ?? 22}px;margin-top:12px;opacity:.9">${esc(c.subtitle)}</div>` : ""}
        <div class="rule" style="width:56px;margin:22px 0 14px"></div>
        <div class="by">${esc(c.by)}</div>
        <div class="pub" style="margin-top:8px;opacity:.72">${esc(c.pub)}</div>
      </div>
      ${footer(c)}</div>`;
  },

  // Dark field with the art seen through a circular or arched window.
  window(c) {
    const d = c.winD ?? 380, top = c.winTop ?? 92, shape = c.shape ?? "circle";
    const radius = shape === "arch" ? `${d / 2}px ${d / 2}px 0 0` : "50%";
    const hh = shape === "arch" ? Math.round(d * 1.12) : d;
    return `<div class="cover grain">
      <div style="position:absolute;left:0;right:0;top:44px;display:flex;justify-content:center">${mark(c)}</div>
      <div style="position:absolute;left:${(640 - d) / 2 - 12}px;top:${top - 12}px;width:${d + 24}px;height:${hh + 24}px;border:1px solid var(--accent);border-radius:${shape === "arch" ? `${d / 2 + 12}px ${d / 2 + 12}px 0 0` : "50%"};opacity:.6"></div>
      <div class="art" style="left:${(640 - d) / 2}px;top:${top}px;width:${d}px;height:${hh}px;border-radius:${radius};background-image:url(${img(c.art)});background-position:${c.pos ?? "center"};background-size:${c.size ?? "cover"};filter:${c.filter ?? "none"};box-shadow:0 0 80px ${c.glow ?? "rgba(120,160,255,.18)"}"></div>
      <div style="position:absolute;left:56px;right:56px;top:${top + hh + 40}px;text-align:center">
        <div class="eyebrow" style="margin-bottom:14px">${esc(c.eyebrow)}</div>
        <div class="title" style="font-size:${titleSize(c, 38)}px">${c.titleHtml ?? esc(c.title)}</div>
        ${c.subtitle ? `<div class="sub" style="font-size:${c.subSize ?? 19}px;margin-top:10px;opacity:.85">${esc(c.subtitle)}</div>` : ""}
      </div>
      <div style="position:absolute;left:56px;right:56px;bottom:50px;text-align:center">
        <div class="by">${esc(c.by)}</div>
        <div class="pub" style="margin-top:8px;opacity:.7">${esc(c.pub)}</div>
      </div>
      ${footer(c)}</div>`;
  },

  // Original generative artwork (SVG) — no third-party image.
  svg(c) {
    const art = fs.readFileSync(path.join(here, "art", `${c.svg}.svg`), "utf8");
    return `<div class="cover grain">
      <div style="position:absolute;inset:0">${art}</div>
      <div style="position:absolute;inset:22px;border:1px solid var(--accent);opacity:.5"></div>
      <div style="position:absolute;left:48px;top:46px">${mark(c)}</div>
      <div style="position:absolute;left:52px;right:52px;${c.textTop ? `top:${c.textTop}px` : `bottom:${c.textBottom ?? 64}px`}">
        <div class="eyebrow" style="margin-bottom:16px">${esc(c.eyebrow)}</div>
        <div class="title" style="font-size:${titleSize(c, 46)}px">${c.titleHtml ?? esc(c.title)}</div>
        ${c.subtitle ? `<div class="sub" style="font-size:${c.subSize ?? 21}px;margin-top:12px;opacity:.88">${esc(c.subtitle)}</div>` : ""}
        <div class="rule" style="width:56px;margin:22px 0 14px"></div>
        <div class="by">${esc(c.by)}</div>
        <div class="pub" style="margin-top:8px;opacity:.72">${esc(c.pub)}</div>
      </div>
      ${footer(c)}</div>`;
  },
};

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 640, height: 833 }, deviceScaleFactor: 2 });
fs.mkdirSync(outDir, { recursive: true });
for (const [slug, c] of Object.entries(cfg)) {
  if (only.length && !only.includes(slug)) continue;
  const html = `<!doctype html><html><head><meta charset="utf-8">${FONTS}<style>${base(c)}</style></head><body>${layouts[c.layout](c)}</body></html>`;
  await page.setContent(html, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(outDir, `${slug}.png`) });
  console.log("rendered", slug);
}
await browser.close();
