/**
 * Builds the cover images of every Academy flagship course and module in
 * public/academy/courses (see courseImage / moduleImage in
 * src/lib/academy-courses.ts).
 *
 * Course covers: the course's own Unsplash photo (Unsplash Licence: free
 * commercial use, no permission needed), fetched from the Unsplash CDN,
 * cropped to 16:9 and self-hosted as WebP. No photo is used twice.
 *
 * Module images: rendered artwork, unique per module: a composition family, palette and light layout
 * seeded from the course and module number, around the course's or
 * module's own emblem (a Lucide icon, ISC licence). Brand base: deep royal
 * purple with gold; each Center adds its own accent colour.
 *
 *   bun scripts/generate-academy-art.ts            # only missing images
 *   bun scripts/generate-academy-art.ts --force    # re-render everything
 */

import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { ACADEMY_COURSES } from "../src/lib/academy-courses";

const OUT = join(process.cwd(), "public/academy/courses");
const ICONS = join(process.cwd(), "node_modules/lucide-react/dist/esm/icons");
const FORCE = process.argv.includes("--force");

/** Accent colours per Center, in Center order. */
const CENTER_ACCENTS: [string, string][] = [
  ["#2dd4bf", "#7dd3fc"], // 01 research: teal / sky
  ["#f59e0b", "#fb7185"], // 02 writing: amber / rose
  ["#34d399", "#a3e635"], // 03 education: emerald / lime
  ["#e879f9", "#a78bfa"], // 04 psychology: fuchsia / violet
  ["#38bdf8", "#818cf8"], // 05 business: sky / indigo
  ["#facc15", "#4ade80"], // 06 economics: gold / green
  ["#22d3ee", "#60a5fa"], // 07 science: cyan / blue
  ["#fb7185", "#fdba74"], // 08 social: rose / peach
  ["#f87171", "#fbbf24"], // 09 law: crimson / amber
  ["#818cf8", "#22d3ee"], // 10 professional: indigo / cyan
];
const GOLD = "#e9c97a";

/* ── utilities ── */

function prng(seed: number) {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hexToHsl(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
const hsl = (h: number, s: number, l: number) => `hsl(${((h % 360) + 360) % 360.0} ${Math.round(s * 100)}% ${Math.round(l * 100)}%)`;
const shift = (hex: string, dh: number, dl = 0) => {
  const [h, s, l] = hexToHsl(hex);
  return hsl(h + dh, s, Math.min(0.85, Math.max(0.2, l + dl)));
};

const iconCache = new Map<string, string>();
/** A Lucide icon's SVG elements (24×24 grid), read from lucide-react. */
function iconMarkup(name: string): string {
  const hit = iconCache.get(name);
  if (hit) return hit;
  const src = readFileSync(join(ICONS, `${name}.js`), "utf8");
  const body = src.match(/const __iconNode = (\[[\s\S]*?\]);/)?.[1];
  if (!body) throw new Error(`No icon data for ${name}`);
  const nodes = Function(`return ${body}`)() as [string, Record<string, string>][];
  const svg = nodes
    .map(([tag, attrs]) => `<${tag} ${Object.entries(attrs).filter(([k]) => k !== "key").map(([k, v]) => `${k}="${v}"`).join(" ")}/>`)
    .join("");
  iconCache.set(name, svg);
  return svg;
}

const f = (n: number) => n.toFixed(1);

/* ── composition families ── */

type Ctx = { r: () => number; a1: string; a2: string; ex: number; ey: number };

function flow({ r, a1, a2 }: Ctx): string {
  let out = "";
  const lift = (r() - 0.5) * 500;
  for (let i = 0; i < 70; i++) {
    const y = r() * 1100 - 100;
    const c = i % 3 === 0 ? GOLD : i % 2 ? a1 : a2;
    out += `<path d="M -120 ${f(y)} C ${f(400 + r() * 200)} ${f(y + lift * r())}, ${f(900 + r() * 200)} ${f(y - lift * r())}, 1720 ${f(y + (r() - 0.5) * 300)}" fill="none" stroke="${c}" stroke-opacity="${f(0.05 + r() * 0.28)}" stroke-width="${f(0.8 + r() * 2)}"/>`;
  }
  return out;
}

function constellation({ r, a1 }: Ctx): string {
  const pts = Array.from({ length: 80 }, () => [r() * 1600, r() * 900] as const);
  let out = "";
  for (let i = 0; i < pts.length; i++)
    for (let j = i + 1; j < pts.length; j++) {
      const d = Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]);
      if (d < 165) out += `<line x1="${f(pts[i][0])}" y1="${f(pts[i][1])}" x2="${f(pts[j][0])}" y2="${f(pts[j][1])}" stroke="${a1}" stroke-opacity="${f(0.32 * (1 - d / 165))}" stroke-width="1.2"/>`;
    }
  pts.forEach(([x, y], i) => {
    out += `<circle cx="${f(x)}" cy="${f(y)}" r="${i % 6 === 0 ? 4.5 : 2}" fill="${i % 6 === 0 ? GOLD : a1}" fill-opacity="${i % 6 === 0 ? 0.95 : 0.6}"/>`;
  });
  return out;
}

function orbits({ r, a1, a2, ex, ey }: Ctx): string {
  let out = "";
  for (let i = 0; i < 7; i++) {
    const rx = 300 + i * 70, ry = 90 + i * 34 + r() * 30, rot = -25 + r() * 50;
    const c = i % 2 ? a1 : GOLD;
    out += `<ellipse cx="${ex}" cy="${ey}" rx="${f(rx)}" ry="${f(ry)}" fill="none" stroke="${c}" stroke-opacity="${f(0.16 + r() * 0.22)}" stroke-width="${i === 2 ? 2.2 : 1.2}" transform="rotate(${f(rot)} ${ex} ${ey})"/>`;
    const t = r() * Math.PI * 2;
    const px = ex + rx * Math.cos(t), py = ey + ry * Math.sin(t);
    const rad = (rot * Math.PI) / 180;
    const qx = ex + (px - ex) * Math.cos(rad) - (py - ey) * Math.sin(rad);
    const qy = ey + (px - ex) * Math.sin(rad) + (py - ey) * Math.cos(rad);
    out += `<circle cx="${f(qx)}" cy="${f(qy)}" r="${f(4 + r() * 6)}" fill="${i % 2 ? a2 : GOLD}"/>`;
  }
  return out;
}

function grid({ r, a1, ex }: Ctx): string {
  const horizon = 520 + r() * 80;
  let out = `<g opacity="0.75">`;
  for (let i = -16; i <= 16; i++) out += `<line x1="${ex}" y1="${f(horizon)}" x2="${f(ex + i * 160)}" y2="900" stroke="${a1}" stroke-opacity="0.28" stroke-width="1.2"/>`;
  for (let k = 1; k < 12; k++) {
    const y = horizon + Math.pow(k / 11, 2.2) * (900 - horizon);
    out += `<line x1="0" y1="${f(y)}" x2="1600" y2="${f(y)}" stroke="${GOLD}" stroke-opacity="${f(0.08 + k * 0.022)}" stroke-width="1.2"/>`;
  }
  out += `<line x1="0" y1="${f(horizon)}" x2="1600" y2="${f(horizon)}" stroke="${GOLD}" stroke-opacity="0.55" stroke-width="2"/></g>`;
  for (let i = 0; i < 26; i++) out += `<rect x="${f(r() * 1600)}" y="${f(r() * horizon * 0.9)}" width="2" height="${f(30 + r() * 140)}" fill="${a1}" fill-opacity="${f(0.1 + r() * 0.25)}"/>`;
  return out;
}

function waves({ r, a1, a2 }: Ctx): string {
  let out = "";
  const base = 200 + r() * 200, freq = 0.004 + r() * 0.004, phase = r() * 6;
  for (let i = 0; i < 30; i++) {
    let d = "";
    const amp = 40 + i * 4 + r() * 20;
    for (let x = -20; x <= 1620; x += 20) {
      const y = base + i * 18 + Math.sin(x * freq + phase + i * 0.18) * amp * Math.sin(x * 0.0015 + i * 0.05);
      d += `${x === -20 ? "M" : "L"} ${x} ${f(y)} `;
    }
    out += `<path d="${d}" fill="none" stroke="${i % 5 === 0 ? GOLD : i % 2 ? a1 : a2}" stroke-opacity="${f(0.1 + (i % 5 === 0 ? 0.35 : 0.12))}" stroke-width="${i % 5 === 0 ? 2 : 1.1}"/>`;
  }
  return out;
}

function facets({ r, a1, a2 }: Ctx): string {
  let out = "";
  for (let i = 0; i < 34; i++) {
    const cx = r() * 1600, cy = r() * 900, s = 40 + r() * 150, sides = r() < 0.5 ? 6 : 3, rot = r() * Math.PI;
    const pts = Array.from({ length: sides }, (_, k) => {
      const t = rot + (k * Math.PI * 2) / sides;
      return `${f(cx + s * Math.cos(t))},${f(cy + s * Math.sin(t))}`;
    }).join(" ");
    const c = i % 4 === 0 ? GOLD : i % 2 ? a1 : a2;
    out += `<polygon points="${pts}" fill="${c}" fill-opacity="${f(0.03 + r() * 0.08)}" stroke="${c}" stroke-opacity="${f(0.2 + r() * 0.3)}" stroke-width="1.2"/>`;
  }
  return out;
}

const FAMILIES = [flow, constellation, orbits, grid, waves, facets];

/* ── one image ── */

function artwork(seed: number, icon: string, accents: [string, string], hue: number, family: number): string {
  const r = prng(seed);
  const a1 = shift(accents[0], hue), a2 = shift(accents[1], hue * 1.5, 0.05);
  const ex = 1080 + r() * 200, ey = 400 + r() * 120;
  const ctx: Ctx = { r, a1, a2, ex, ey };
  const deep = hsl(268 + hue * 0.4, 0.62, 0.09), mid = hsl(272 + hue * 0.6, 0.58, 0.2);
  const blobs = Array.from({ length: 4 }, (_, i) => {
    const c = [a1, "#6d28d9", GOLD, a2][i];
    return `<circle cx="${f(r() * 1600)}" cy="${f(r() * 900)}" r="${f(260 + r() * 260)}" fill="${c}" fill-opacity="${f(i === 2 ? 0.28 : 0.45 + r() * 0.25)}"/>`;
  }).join("");
  const bokeh = Array.from({ length: 22 }, (_, i) => `<circle cx="${f(r() * 1600)}" cy="${f(r() * 900)}" r="${f(3 + r() * 22)}" fill="${i % 3 ? GOLD : a1}" fill-opacity="${f(0.12 + r() * 0.35)}"/>`).join("");
  const stars = Array.from({ length: 90 }, () => `<circle cx="${f(r() * 1600)}" cy="${f(r() * 900)}" r="${f(0.6 + r() * 1.6)}" fill="#fff" fill-opacity="${f(0.2 + r() * 0.6)}"/>`).join("");
  const scale = 13 + r() * 3;
  const glyph = iconMarkup(icon);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" width="1600" height="900">
<defs>
  <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${deep}"/><stop offset="1" stop-color="${mid}"/></linearGradient>
  <radialGradient id="vig" cx="0.5" cy="0.5" r="0.78"><stop offset="0.55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#05010f" stop-opacity="0.7"/></radialGradient>
  <radialGradient id="disc" cx="0.4" cy="0.35" r="0.75"><stop offset="0" stop-color="#ffffff" stop-opacity="0.22"/><stop offset="0.6" stop-color="#ffffff" stop-opacity="0.05"/><stop offset="1" stop-color="#ffffff" stop-opacity="0.02"/></radialGradient>
  <linearGradient id="ink" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="24" y2="24"><stop offset="0" stop-color="#fff6d8"/><stop offset="0.5" stop-color="${GOLD}"/><stop offset="1" stop-color="${a1}"/></linearGradient>
  <filter id="haze" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="120"/></filter>
  <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.1"/></filter>
  <filter id="soft"><feGaussianBlur stdDeviation="4"/></filter>
  <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="${seed % 997}"/><feColorMatrix type="saturate" values="0"/></filter>
</defs>
<rect width="1600" height="900" fill="url(#bg)"/>
<g filter="url(#haze)">${blobs}</g>
<g>${FAMILIES[family](ctx)}</g>
${stars}
<g filter="url(#soft)">${bokeh}</g>
<g transform="translate(${f(ex)} ${f(ey)})">
  <circle r="250" fill="url(#disc)" stroke="#ffffff" stroke-opacity="0.22" stroke-width="1.5"/>
  <circle r="300" fill="none" stroke="${GOLD}" stroke-opacity="0.35" stroke-width="1.2" stroke-dasharray="2 10"/>
  <circle r="200" fill="none" stroke="${a1}" stroke-opacity="0.25" stroke-width="1"/>
  <g transform="scale(${f(scale)}) translate(-12 -12)" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <g stroke="${a1}" stroke-width="2.6" stroke-opacity="0.75" filter="url(#glow)">${glyph}</g>
    <g stroke="url(#ink)" stroke-width="1.35">${glyph}</g>
  </g>
</g>
<rect width="1600" height="900" fill="url(#vig)"/>
<rect width="1600" height="900" filter="url(#grain)" opacity="0.07"/>
</svg>`;
}

async function render(svg: string, file: string, sizes: [string, number, number][]) {
  const base = sharp(Buffer.from(svg), { density: 72 });
  const png = await base.png().toBuffer();
  for (const [suffix, w, h] of sizes) {
    await sharp(png).resize(w, h).webp({ quality: 80, effort: 5 }).toFile(join(OUT, `${file}${suffix}.webp`));
  }
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  let made = 0;
  const photos = ACADEMY_COURSES.map((c) => c.photo);
  const dup = photos.find((p, i) => photos.indexOf(p) !== i);
  if (dup) throw new Error(`Photo ${dup} is used by more than one course`);
  for (const course of ACADEMY_COURSES) {
    const n = Number(course.number);
    const centerIndex = Number(course.center.number) - 1;
    const accents = CENTER_ACCENTS[centerIndex];
    const inCenter = (n - 1) % 10;
    const hue = (inCenter - 4.5) * 7;
    if (FORCE || !existsSync(join(OUT, `${course.number}.webp`))) {
      const res = await fetch(`https://images.unsplash.com/photo-${course.photo}?w=1600&h=900&fit=crop&crop=entropy&q=85&fm=jpg`);
      if (!res.ok) throw new Error(`Photo for ${course.number} (${course.photo}): HTTP ${res.status}`);
      const jpg = Buffer.from(await res.arrayBuffer());
      await sharp(jpg).resize(1600, 900, { fit: "cover" }).webp({ quality: 78, effort: 5 }).toFile(join(OUT, `${course.number}.webp`));
      await sharp(jpg).resize(640, 360, { fit: "cover" }).webp({ quality: 74, effort: 5 }).toFile(join(OUT, `${course.number}-640.webp`));
      made++;
    }
    for (let k = 0; k < 4; k++) {
      const file = `${course.number}-m${k + 1}`;
      if (!FORCE && existsSync(join(OUT, `${file}.webp`))) continue;
      await render(artwork(n * 101 + (k + 1) * 17, course.modules[k].icon, accents, hue + (k - 1.5) * 14, (n * 5 + k + 1) % 6), file, [["", 800, 450]]);
      made++;
    }
    process.stdout.write(`\r${course.number}`);
  }
  console.log(`\nWrote ${made} images into public/academy/courses`);
}

main().catch((e) => { console.error(e); process.exit(1); });
