/**
 * One-off, production only (1 December 2026): records the platform owner's
 * own ORCID iD (https://orcid.org/0009-0003-6670-5652), given by him, on his
 * account. Only sets it when the account has no ORCID iD yet; never changes
 * an existing one. Fails (so the next deploy retries) if the owner's account
 * is not found exactly once.
 *
 * Usage: bun run scripts/set-owner-orcid.ts
 */
import { db } from "../src/lib/db";
import { PLATFORM_OWNER_WHERE } from "../src/lib/compliance-server";

const ORCID = "0009-0003-6670-5652";

async function main() {
  const owners = await db.user.findMany({ where: { ...PLATFORM_OWNER_WHERE, fullName: { contains: "Tapayan", mode: "insensitive" } }, select: { id: true, orcid: true } });
  if (owners.length !== 1) throw new Error(`Expected exactly one platform owner account, found ${owners.length}; nothing changed.`);
  const owner = owners[0];
  const taken = await db.user.findFirst({ where: { orcid: ORCID, id: { not: owner.id } }, select: { id: true } });
  if (taken) throw new Error("Another account already holds this ORCID iD; nothing changed.");
  if (owner.orcid) {
    console.log(`[set-owner-orcid] account already has an ORCID iD (${owner.orcid}); left as it is.`);
    return;
  }
  await db.user.update({ where: { id: owner.id }, data: { orcid: ORCID } });
  await db.auditLog.create({ data: { userId: owner.id, action: "ORCID_SET", entityType: "USER", entityId: owner.id, metadata: JSON.stringify({ orcid: ORCID, via: "deploy", instructedOn: "2026-12-01" }) } });
  console.log("[set-owner-orcid] ORCID iD recorded on the owner's account.");
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
