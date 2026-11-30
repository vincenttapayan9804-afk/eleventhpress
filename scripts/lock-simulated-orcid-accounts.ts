/**
 * One-off, production only (30 November 2026). Until this fix, the ORCID
 * callback's "simulated" mode was reachable on the live site: anyone could
 * create a signed-in AUTHOR account with a made-up ORCID iD and the shared
 * password "orcid". This locks every such account:
 *  - replaces the shared password with a random one nobody knows,
 *  - signs the account out everywhere,
 *  - writes one SIMULATED_ORCID_ACCOUNTS_LOCKED audit entry with the count.
 * Nothing is deleted: the owner decides what to do with any content.
 *
 * Usage: bun run scripts/lock-simulated-orcid-accounts.ts
 */
import crypto from "crypto";
import { db } from "../src/lib/db";
import { hashPassword } from "../src/lib/auth";
import { revokeOtherSessions } from "../src/lib/user-sessions";

async function main() {
  const users = await db.user.findMany({
    where: {
      OR: [
        { orcidAccessToken: { startsWith: "sim_access_" } },
        { AND: [{ email: { endsWith: "@orcid.org" } }, { affiliation: { startsWith: "Simulated ORCID User" } }] },
      ],
    },
    select: { id: true },
  });
  for (const u of users) {
    await db.user.update({ where: { id: u.id }, data: { passwordHash: hashPassword(crypto.randomBytes(32).toString("hex")) } });
    await revokeOtherSessions(u.id);
  }
  await db.auditLog.create({
    data: { action: "SIMULATED_ORCID_ACCOUNTS_LOCKED", entityType: "USER", entityId: "simulated-orcid", metadata: JSON.stringify({ locked: users.length, ids: users.map((u) => u.id) }) },
  });
  console.log(`[lock-simulated-orcid-accounts] locked ${users.length} account(s)`);
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
