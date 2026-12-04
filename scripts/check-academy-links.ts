/**
 * EPA-QAS-001 / PF-12: checks every official-source link cited on Academy
 * course, framework and policy pages. Run before enrolment opens and at each
 * annual check:  bun run scripts/check-academy-links.ts
 * Exits 1 if any link fails, so it can also run in CI.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dir, "..", "src", "lib");
const files = [
  ...readdirSync(join(root, "academy-courses")).map((f) => join(root, "academy-courses", f)),
  join(root, "academy-frameworks.ts"),
  join(root, "academy-policies.ts"),
];
const urls = [...new Set(files.flatMap((f) => readFileSync(f, "utf8").match(/https?:\/\/[^"'\s)]+/g) ?? []))].sort();

async function check(url: string): Promise<[string, string]> {
  for (const method of ["HEAD", "GET"] as const) {
    try {
      const res = await fetch(url, { method, redirect: "follow", signal: AbortSignal.timeout(20_000), headers: { "user-agent": "Mozilla/5.0 (Eleventh Press link check)" } });
      if (res.ok) return ["ok", `${res.status}${res.url !== url ? ` -> ${res.url}` : ""}`];
      if (method === "GET") return ["fail", String(res.status)];
    } catch (e) {
      if (method === "GET") return ["fail", (e as Error).message];
    }
  }
  return ["fail", "unknown"];
}

const results = await Promise.all(urls.map(async (u) => [u, ...(await check(u))] as const));
let failed = 0;
for (const [u, state, detail] of results) {
  if (state === "fail") failed++;
  console.log(`${state === "ok" ? "OK  " : "FAIL"}  ${u}  (${detail})`);
}
console.log(`\n${urls.length - failed} of ${urls.length} links OK`);
process.exit(failed ? 1 : 0);
