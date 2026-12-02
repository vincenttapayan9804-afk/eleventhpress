/**
 * Fetches the photograph of every Academy flagship course and module into
 * public/academy/courses (see courseImage / moduleImage in
 * src/lib/academy-courses.ts).
 *
 * Every course and every module (core and extended) has its own Unsplash photo (Unsplash
 * Licence: free to use, including commercially, without permission). Each
 * is fetched from the Unsplash CDN, cropped to 16:9 and self-hosted as WebP.
 * No photo is used twice.
 *
 *   bun scripts/fetch-academy-photos.ts           # only missing images
 *   bun scripts/fetch-academy-photos.ts --force   # fetch everything again
 */

import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { ACADEMY_COURSES, courseModules } from "../src/lib/academy-courses";

const OUT = join(process.cwd(), "public/academy/courses");
const FORCE = process.argv.includes("--force");

async function photo(id: string, width: number): Promise<Buffer> {
  const url = `https://images.unsplash.com/photo-${id}?w=${width}&h=${Math.round((width * 9) / 16)}&fit=crop&crop=entropy&q=85&fm=jpg`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Unsplash photo ${id}: HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  const all = ACADEMY_COURSES.flatMap((c) => [c.photo, ...courseModules(c).map((m) => m.photo)]);
  const dup = all.find((p, i) => all.indexOf(p) !== i);
  if (dup) throw new Error(`Photo ${dup} is used more than once`);

  let made = 0;
  for (const course of ACADEMY_COURSES) {
    if (FORCE || !existsSync(join(OUT, `${course.number}.webp`))) {
      const jpg = await photo(course.photo, 1600);
      await sharp(jpg).resize(1600, 900, { fit: "cover" }).webp({ quality: 78, effort: 5 }).toFile(join(OUT, `${course.number}.webp`));
      await sharp(jpg).resize(640, 360, { fit: "cover" }).webp({ quality: 74, effort: 5 }).toFile(join(OUT, `${course.number}-640.webp`));
      made++;
    }
    const modules = courseModules(course);
    for (let k = 0; k < modules.length; k++) {
      const file = join(OUT, `${course.number}-m${k + 1}.webp`);
      if (!FORCE && existsSync(file)) continue;
      const jpg = await photo(modules[k].photo, 800);
      await sharp(jpg).resize(800, 450, { fit: "cover" }).webp({ quality: 76, effort: 5 }).toFile(file);
      made++;
    }
    process.stdout.write(`\r${course.number}`);
  }
  console.log(`\nWrote ${made} images into public/academy/courses`);
}

main().catch((e) => { console.error(e); process.exit(1); });
