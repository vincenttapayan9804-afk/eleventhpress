// Builds the Media section's editorial covers (news and blog) (1200×630 JPEG, also the social-share
// image) and the in-story pictures for the stories in src/lib/media/news.ts.
//
// Usage: node scripts/newsroom-covers/render.mjs <image-dir> [slug...]
//
// <image-dir> holds the public-domain photographs named in COVERS below as
// <key>.jpg (download the 1280px Wikimedia Commons thumbnail of each file in
// the story's coverArt / figure `sourceUrl`). Original illustrations live in
// art/. Output goes to public/newsroom/<slug>/.
import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const [, , imgDir, ...only] = process.argv;
const here = path.dirname(new URL(import.meta.url).pathname);
const root = path.resolve(here, "../..");
const out = (slug) => path.join(root, "public/newsroom", slug);

/** Cover settings per story: background, short headline, the number and its label. */
const COVERS = {
  "who-global-tuberculosis-report-2026-key-findings": {
    bg: "tb", pos: "70% 50%", hue: 12, eyebrow: "News · Health",
    headline: "TB deaths fall, but the diagnosis gap remains", stat: "1.13M", label: "TB deaths in 2025, down 4% on 2024", source: "WHO Global Tuberculosis Report 2026",
  },
  "imf-world-economic-outlook-october-2026-global-growth": {
    bg: "refinery", pos: "60% 60%", hue: 220, eyebrow: "News · Business & Economy",
    headline: "An energy shock meets an AI boom", stat: "3.1%", label: "Global growth forecast for 2026", source: "IMF World Economic Outlook, October 2026",
  },
  "nobel-prize-medicine-2026-optogenetics": {
    bg: "chlamy", pos: "70% 45%", hue: 285, filter: "invert(1) grayscale(1) contrast(1.1)", tint: 0.7, eyebrow: "News · Nobel Prize in Medicine",
    headline: "A light switch for brain cells", stat: "Optogenetics", label: "Neurons switched on and off with light", source: "Nobel Prize in Physiology or Medicine 2026",
  },
  "stanford-ai-index-2026-key-findings": {
    bg: "pleiades_c", pos: "right center", size: "auto 100%", hue: 200, eyebrow: "News · Technology",
    headline: "AI capability surges, safety lags behind", stat: "53%", label: "Generative AI adoption within three years", source: "Stanford HAI AI Index 2026",
  },
  "oecd-education-at-a-glance-2026-teacher-shortages": {
    bg: "classroom", pos: "60% 45%", hue: 160, eyebrow: "News · Education",
    headline: "The teacher shortage is about qualifications", stat: "9.1%", label: "Teachers not fully qualified, OECD average", source: "OECD Education at a Glance 2026",
  },
  "gallup-state-of-the-global-workplace-2026-employee-engagement": {
    bg: "meeting", pos: "70% 30%", hue: 35, eyebrow: "News · Workplace Psychology",
    headline: "Engagement falls as managers burn out", stat: "20%", label: "Employees engaged at work worldwide, 2025", source: "Gallup State of the Global Workplace 2026",
  },
  "nobel-prize-physics-2026-francis-halzen-icecube": {
    bg: "icl", pos: "85% 85%", hue: 240, filter: "saturate(1.1) brightness(1.1)", tint: 0, eyebrow: "News · Nobel Prize in Physics",
    headline: "A neutrino telescope buried in Antarctic ice", stat: "1 km³", label: "Of ice turned into the IceCube observatory", source: "Nobel Prize in Physics 2026 · IceCube",
  },
  "global-physical-activity-unchanged-nature-2026": {
    bg: "rowing", pos: "65% 50%", hue: 140, eyebrow: "News · Health & Fitness",
    headline: "Two decades of policy, no more movement", stat: "1 in 3", label: "Adults miss WHO physical-activity guidelines", source: "Nature Health & Nature Medicine, 2026",
  },
  "gem-global-entrepreneurship-monitor-2025-2026-survival-gap": {
    bg: "store", pos: "60% 50%", hue: 55, eyebrow: "News · Entrepreneurship",
    headline: "Startups at record highs struggle to survive", stat: "36 / 53", label: "Economies where startup finance is insufficient", source: "GEM 2025/2026 Global Report",
  },
  "nobel-prize-chemistry-2026-kagan-soai-homochirality": {
    art: "chirality-cover", pos: "center", hue: 320, eyebrow: "News · Nobel Prize in Chemistry",
    headline: "How molecules choose a hand", stat: "1 hand", label: "Life builds key molecules in one mirror-image form", source: "Nobel Prize in Chemistry 2026",
  },
  // Blog posts
  "generative-ai-productivity-evidence-workplace": {
    bg: "headset", pos: "70% 15%", hue: 190, eyebrow: "Blog · Technology",
    headline: "Does generative AI really make us more productive?", stat: "+14%", label: "Support issues resolved per hour with an AI assistant", source: "Brynjolfsson, Li & Raymond, NBER / QJE",
  },
  "how-many-steps-a-day-exercise-evidence": {
    bg: "caillebotte", pos: "75% 55%", hue: 130, eyebrow: "Blog · Health & Fitness", filter: "saturate(.9) contrast(1.05)", tint: 0.35,
    headline: "How many steps a day do you really need?", stat: "7,000", label: "Daily steps linked to 47% lower risk of death vs 2,000", source: "Ding et al., The Lancet Public Health, 2025",
  },
  "science-of-learning-retrieval-practice-spaced-repetition": {
    bg: "homer", pos: "60% 50%", hue: 265, eyebrow: "Blog · Education & Psychology", filter: "saturate(.95) brightness(1.1)", tint: 0.2,
    headline: "Why retrieval practice and spacing beat rereading", stat: "61%", label: "Recalled after a week by self-testing, against 40% by rereading", source: "Roediger & Karpicke, Psychological Science, 2006",
  },
  "research-integrity-paper-mills-retractions": {
    bg: "piltdown", pos: "75% 80%", hue: 0, eyebrow: "Blog · Research", filter: "brightness(1.2)", tint: 0.12,
    headline: "Research integrity in the paper-mill era", stat: "10,000+", label: "Research papers retracted in 2023, a record", source: "Van Noorden, Nature, 2023",
  },
  "why-new-businesses-fail-startup-survival-data": {
    bg: "laundry", pos: "80% 70%", hue: 45, eyebrow: "Blog · Business & Entrepreneurship",
    headline: "Why do new businesses fail?", stat: "~50%", label: "New US businesses still operating after five years", source: "U.S. Bureau of Labor Statistics",
  },
};

/** In-story pictures: [slug, output name, source (photo key or art:<name>)]. */
const FIGURES = [
  ["who-global-tuberculosis-report-2026-key-findings", "tb-bacteria", "tb"],
  ["imf-world-economic-outlook-october-2026-global-growth", "oil-refinery", "refinery"],
  ["nobel-prize-medicine-2026-optogenetics", "chlamydomonas", "chlamy"],
  ["nobel-prize-medicine-2026-optogenetics", "how-optogenetics-works", "art:optogenetics"],
  ["stanford-ai-index-2026-key-findings", "supercomputer", "pleiades_c"],
  ["oecd-education-at-a-glance-2026-teacher-shortages", "classroom", "classroom"],
  ["gallup-state-of-the-global-workplace-2026-employee-engagement", "team-meeting", "meeting"],
  ["nobel-prize-physics-2026-francis-halzen-icecube", "icecube-lab", "icl"],
  ["nobel-prize-physics-2026-francis-halzen-icecube", "how-icecube-works", "art:icecube"],
  ["global-physical-activity-unchanged-nature-2026", "biglin-brothers-racing", "rowing"],
  ["gem-global-entrepreneurship-monitor-2025-2026-survival-gap", "country-store", "store"],
  ["nobel-prize-chemistry-2026-kagan-soai-homochirality", "mirror-image-molecules", "art:chirality"],
  ["nobel-prize-chemistry-2026-kagan-soai-homochirality", "louis-pasteur", "pasteur"],
  ["generative-ai-productivity-evidence-workplace", "support-agent", "headset"],
  ["generative-ai-productivity-evidence-workplace", "jagged-frontier", "art:jagged-frontier"],
  ["how-many-steps-a-day-exercise-evidence", "paris-street", "caillebotte"],
  ["how-many-steps-a-day-exercise-evidence", "who-week", "art:who-week"],
  ["science-of-learning-retrieval-practice-spaced-repetition", "country-school", "homer"],
  ["science-of-learning-retrieval-practice-spaced-repetition", "spaced-retrieval", "art:spaced-retrieval"],
  ["research-integrity-paper-mills-retractions", "piltdown-skull", "piltdown"],
  ["research-integrity-paper-mills-retractions", "tortured-phrases", "art:tortured-phrases"],
  ["why-new-businesses-fail-startup-survival-data", "storefront", "laundry"],
];

const FONTS = `<link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600;9..144,700&family=Inter:wght@400;500;600&display=block" rel="stylesheet">`;
const dataUrl = (file, type) => `data:${type};base64,${fs.readFileSync(file).toString("base64")}`;
const esc = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;");

function coverHtml(c) {
  const bg = c.art
    ? dataUrl(path.join(here, "art", `${c.art}.svg`), "image/svg+xml")
    : dataUrl(path.join(imgDir, `${c.bg}.jpg`), "image/jpeg");
  const statSize = c.stat.length > 8 ? 64 : c.stat.length > 5 ? 80 : 96;
  return `<!doctype html><html><head><meta charset="utf-8">${FONTS}<style>
  *{margin:0;padding:0;box-sizing:border-box}
  body{width:1200px;height:630px;overflow:hidden;font-family:Inter,sans-serif;color:#fff;background:hsl(${c.hue},45%,8%)}
  .bg{position:absolute;inset:0;background:url(${bg}) ${c.pos}/${c.size ?? "cover"} no-repeat;filter:${c.filter ?? (c.art ? "none" : "grayscale(.35) contrast(1.05)")}}
  .tint{position:absolute;inset:0;background:hsl(${c.hue},55%,22%);mix-blend-mode:multiply;opacity:${c.tint ?? (c.art ? 0 : 0.55)}}
  .shade{position:absolute;inset:0;background:linear-gradient(90deg,hsla(${c.hue},50%,7%,.97) 0%,hsla(${c.hue},50%,7%,.9) 38%,hsla(${c.hue},50%,7%,.35) 68%,hsla(${c.hue},50%,7%,.1) 100%)}
  .frame{position:absolute;inset:18px;border:1px solid hsla(42,70%,70%,.35)}
  .col{position:absolute;left:64px;top:52px;bottom:52px;width:600px;display:flex;flex-direction:column}
  .mark{display:flex;align-items:center;gap:10px;font:600 13px/1 Inter;letter-spacing:.28em;text-transform:uppercase;color:hsl(42,70%,72%)}
  .mark i{width:22px;height:22px;border:1.4px solid hsl(42,70%,72%);border-radius:50%;display:grid;place-items:center;font:700 8.5px/1 Fraunces;font-style:normal}
  .eyebrow{margin-top:30px;font:600 14px/1 Inter;letter-spacing:.22em;text-transform:uppercase;color:hsl(${c.hue},70%,86%)}
  h1{margin-top:14px;font:700 44px/1.08 Fraunces;letter-spacing:-.01em;text-shadow:0 2px 24px rgba(0,0,0,.35)}
  .stat{margin-top:auto;display:flex;align-items:baseline;gap:18px}
  .num{font:700 ${statSize}px/1 Fraunces;color:hsl(42,80%,70%)}
  .lab{font:500 19px/1.3 Inter;color:#f1ecf9;max-width:300px}
  .src{margin-top:18px;padding-top:14px;border-top:1px solid rgba(255,255,255,.22);font:400 13px/1.3 Inter;color:rgba(255,255,255,.72);letter-spacing:.02em}
  </style></head><body>
  <div class="bg"></div><div class="tint"></div><div class="shade"></div><div class="frame"></div>
  <div class="col">
    <div class="mark"><i>XI</i>Eleventh Press ${c.eyebrow.startsWith("Blog") ? "Blog" : "Newsroom"}</div>
    <div class="eyebrow">${esc(c.eyebrow)}</div>
    <h1>${esc(c.headline)}</h1>
    <div class="stat"><span class="num">${esc(c.stat)}</span><span class="lab">${esc(c.label)}</span></div>
    <div class="src">Source: ${esc(c.source)}</div>
  </div></body></html>`;
}

// Uses the system Chromium when PLAYWRIGHT_CHROMIUM is set (e.g. /opt/pw-browsers/chromium).
const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM } : {});
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
for (const [slug, c] of Object.entries(COVERS)) {
  if (only.length && !only.includes(slug)) continue;
  fs.mkdirSync(out(slug), { recursive: true });
  await page.setViewportSize({ width: 1200, height: 630 });
  await page.setContent(coverHtml(c), { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(out(slug), "cover.jpg"), type: "jpeg", quality: 86 });
  console.log("cover", slug);
}

// In-story pictures: photographs re-encoded as WebP, illustrations rendered from SVG.
for (const [slug, name, src] of FIGURES) {
  if (only.length && !only.includes(slug)) continue;
  fs.mkdirSync(out(slug), { recursive: true });
  const target = path.join(out(slug), `${name}.webp`);
  let input = path.join(imgDir, `${src}.jpg`);
  if (src.startsWith("art:")) {
    const svg = fs.readFileSync(path.join(here, "art", `${src.slice(4)}.svg`), "utf8");
    const [, w, h] = svg.match(/width="(\d+)" height="(\d+)"/);
    await page.setViewportSize({ width: +w, height: +h });
    await page.setContent(`<html><head>${FONTS}</head><body style="margin:0">${svg}</body></html>`, { waitUntil: "networkidle" });
    input = path.join(out(slug), `${name}.png`);
    await page.screenshot({ path: input });
  }
  execFileSync("python3", ["-c", `
from PIL import Image
import sys
im = Image.open(sys.argv[1]).convert("RGB")
if im.width > 1280: im = im.resize((1280, round(im.height * 1280 / im.width)), Image.LANCZOS)
im.save(sys.argv[2], "WEBP", quality=82, method=6)
print(im.size)`, input, target], { stdio: "inherit" });
  if (src.startsWith("art:")) fs.rmSync(input);
  console.log("figure", slug, name);
}
await browser.close();
