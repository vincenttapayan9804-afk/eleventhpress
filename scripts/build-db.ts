/**
 * Database step of `bun run build`.
 *
 * Production (and local) builds: `prisma db push`, then the maintenance steps,
 * exactly as before.
 *
 * Preview builds: until 30 November 2026 they ran the same steps against the
 * same database as the live site, so a schema change on an unmerged branch
 * changed the live database. Now a preview build only generates the Prisma
 * client and never writes to the database, UNLESS the owner has given Preview
 * deployments their own database and set PREVIEW_DB_ISOLATED=1 for them in
 * Vercel. A preview whose schema is ahead of the live database will show
 * errors on the new parts; that is the intended trade-off.
 *
 * Usage: bun run scripts/build-db.ts
 */
import { spawnSync } from "child_process";
import { dbStepsFor } from "../src/lib/build-db-plan";

function run(cmd: string, args: string[]) {
  const r = spawnSync(cmd, args, { stdio: "inherit" });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

const plan = dbStepsFor(process.env);
console.log(`[build-db] ${plan.reason}`);
if (plan.push) run("npx", ["prisma", "db", "push"]);
else run("npx", ["prisma", "generate"]);
if (plan.maintenance) run("bun", ["run", "scripts/build-maintenance.ts"]);
