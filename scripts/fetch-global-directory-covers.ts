/**
 * Fetches the cover photograph of every Global Directories area into
 * public/directories/covers (see COLLECTION_COVER_PHOTO in
 * src/lib/directories/covers.ts).
 *
 * Unsplash Licence: free to use, including commercially, without
 * permission. Each photo is fetched from the Unsplash CDN, cropped to 16:9
 * and self-hosted as WebP, so visitors never load a third-party image.
 *
 *   bun scripts/fetch-global-directory-covers.ts           # only missing images
 *   bun scripts/fetch-global-directory-covers.ts --force   # fetch everything again
 */
import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { COLLECTION_COVER_PHOTO } from "../src/lib/directories/covers";

const OUT = join(process.cwd(), "public/directories/covers");
const FORCE = process.argv.includes("--force");

async function main() {
  mkdirSync(OUT, { recursive: true });
  const ids = Object.values(COLLECTION_COVER_PHOTO);
  const dup = ids.find((p, i) => ids.indexOf(p) !== i);
  if (dup) throw new Error(`Photo ${dup} is used for two areas`);
  let made = 0;
  for (const [area, id] of Object.entries(COLLECTION_COVER_PHOTO)) {
    if (!FORCE && existsSync(join(OUT, `${area}.webp`))) continue;
    const res = await fetch(`https://images.unsplash.com/photo-${id}?w=2000&q=85&fm=jpg`);
    if (!res.ok) throw new Error(`Unsplash photo ${id} (${area}): HTTP ${res.status}`);
    const jpg = Buffer.from(await res.arrayBuffer());
    await sharp(jpg).resize(1600, 900, { fit: "cover", position: "attention" }).webp({ quality: 78, effort: 5 }).toFile(join(OUT, `${area}.webp`));
    await sharp(jpg).resize(640, 360, { fit: "cover", position: "attention" }).webp({ quality: 74, effort: 5 }).toFile(join(OUT, `${area}-640.webp`));
    made++;
  }
  console.log(`Wrote ${made} covers into public/directories/covers`);
}

main().catch((e) => { console.error(e); process.exit(1); });
