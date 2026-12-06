/**
 * Database side of the Open International Knowledge Directory. Rules live in
 * knowledge-directory.ts (pure, tested); this file only reads and writes.
 */
import type { Opportunity, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { CATALOGUE, CATALOGUE_CHECKED_ON, CATALOGUE_UPDATED, catalogueRecord, sameAsCatalogue } from "@/lib/knowledge-directory-catalogue";
import {
  AREA_KEYS, PAGE_SIZE, RECHECK_DAYS, completeness, daysLeft, missingFields, needsRecheck, opportunityFingerprint, opportunityStatus, slugify,
  type DirectoryQuery, type OpportunityStatus,
} from "@/lib/knowledge-directory";
import { IMPORT_SOURCES, importSourceOf } from "@/lib/knowledge-directory-imports";

/** Listings the public may see: published, or suspended (shown with a notice). */
const VISIBLE: Prisma.OpportunityWhereInput = { publishState: { in: ["PUBLISHED", "SUSPENDED"] } };

/** Prisma filter matching opportunityStatus() for a given status, so paging and counts agree with the badges. */
export function statusWhere(status: DirectoryQuery["status"], now: Date): Prisma.OpportunityWhereInput {
  if (status === "all") return VISIBLE;
  if (status === "upcoming") return { publishState: "PUBLISHED", opensAt: { gt: now } };
  const closed: Prisma.OpportunityWhereInput = {
    OR: [
      // "not: null" matters: a bare comparison with an empty date is unknown
      // in SQL, and NOT(unknown) would wrongly drop rolling listings.
      { rolling: false, closesAt: { not: null, lt: now } },
      { closesAt: null, endsAt: { not: null, lt: now } },
    ],
  };
  if (status === "closed") return { publishState: "PUBLISHED", OR: [{ opensAt: null }, { opensAt: { lte: now } }], AND: [closed] };
  return {
    publishState: "PUBLISHED",
    AND: [{ OR: [{ opensAt: null }, { opensAt: { lte: now } }] }, { NOT: closed }],
  };
}

export function directoryWhere(q: DirectoryQuery, now: Date): Prisma.OpportunityWhereInput {
  const and: Prisma.OpportunityWhereInput[] = [statusWhere(q.status, now)];
  if (q.area) and.push({ OR: [{ area: q.area }, { areas: { has: q.area } }] });
  if (q.funding.length) and.push({ funding: { in: q.funding } });
  if (q.selection.length) and.push({ selection: { in: q.selection } });
  if (q.format.length) and.push({ format: { in: q.format } });
  if (q.country) and.push({ OR: [{ eligibleCountries: { has: q.country } }, { eligibleCountries: { has: "WORLDWIDE" } }, { eligibleCountries: { isEmpty: true } }] });
  if (q.level) and.push({ OR: [{ levels: { has: q.level } }, { levels: { has: "ANY" } }, { levels: { isEmpty: true } }] });
  if (q.field) and.push({ fields: { has: q.field } });
  if (q.language) and.push({ languages: { has: q.language } });
  if (q.fee === "none") and.push({ hasFee: false });
  if (q.q) {
    const words = q.q.split(/\s+/).filter((w) => w.length > 1).slice(0, 6);
    for (const w of words) {
      and.push({
        OR: [
          { title: { contains: w, mode: "insensitive" } },
          { summary: { contains: w, mode: "insensitive" } },
          { organiserName: { contains: w, mode: "insensitive" } },
          { subtype: { contains: w, mode: "insensitive" } },
          { fields: { has: w.toLowerCase() } },
        ],
      });
    }
  }
  return { AND: and };
}

/** The public shape of a listing. Never includes the submitter's email or internal notes. */
export function toPublic(o: Opportunity, now: Date = new Date()) {
  const status: OpportunityStatus = opportunityStatus(o, now);
  // "Officially verified" promises a check within 30 days. Once that lapses the
  // public label drops to "Source-listed" until a checker re-verifies.
  const verification = o.verification === "VERIFIED" && needsRecheck(o.lastVerifiedAt, now) ? "SOURCE_LISTED" : o.verification;
  return {
    id: o.id,
    slug: o.slug,
    title: o.title,
    summary: o.summary,
    howToApply: o.howToApply,
    area: o.area,
    areas: o.areas,
    subtype: o.subtype,
    funding: o.funding,
    selection: o.selection,
    format: o.format,
    coverage: o.coverage,
    fundingNote: o.fundingNote,
    hasFee: o.hasFee,
    feeNote: o.feeNote,
    organiserName: o.organiserName,
    organiserUrl: o.organiserUrl,
    organiserRorId: o.organiserRorId,
    officialUrl: o.officialUrl,
    eligibleCountries: o.eligibleCountries,
    eligibilityNote: o.eligibilityNote,
    levels: o.levels,
    fields: o.fields,
    languages: o.languages,
    location: o.location,
    opensAt: o.opensAt?.toISOString() ?? null,
    closesAt: o.closesAt?.toISOString() ?? null,
    rolling: o.rolling,
    timezone: o.timezone,
    startsAt: o.startsAt?.toISOString() ?? null,
    endsAt: o.endsAt?.toISOString() ?? null,
    verification,
    lastVerifiedAt: o.lastVerifiedAt?.toISOString() ?? null,
    evidenceUrl: verification === "VERIFIED" ? o.evidenceUrl : null,
    updatedAt: o.updatedAt.toISOString(),
    status,
    // Set for listings read automatically from an open funding service.
    importedFrom: (() => { const k = importSourceOf(o.starterKey); return k ? { name: IMPORT_SOURCES[k].name, url: o.sourceUrl ?? IMPORT_SOURCES[k].homepage, describe: IMPORT_SOURCES[k].describe } : null; })(),
    daysLeft: status === "OPEN" ? daysLeft(o.rolling ? null : o.closesAt, now, o.timezone) : null,
  };
}
export type PublicOpportunity = ReturnType<typeof toPublic>;

/** Full record for checkers, with the completeness checklist worked out. */
export function toAdmin(o: Opportunity, now: Date = new Date()) {
  return {
    ...toPublic(o, now),
    verification: o.verification,
    publishState: o.publishState,
    evidenceUrl: o.evidenceUrl,
    checkNote: o.checkNote,
    sourceUrl: o.sourceUrl,
    submitterEmail: o.submitterEmail,
    submittedById: o.submittedById,
    verifiedById: o.verifiedById,
    starterKey: o.starterKey,
    createdAt: o.createdAt.toISOString(),
    missing: missingFields(o),
    completeness: completeness(o),
    needsRecheck: o.verification === "VERIFIED" && o.publishState === "PUBLISHED" && needsRecheck(o.lastVerifiedAt, now),
  };
}
export type AdminOpportunity = ReturnType<typeof toAdmin>;

export async function searchOpportunities(q: DirectoryQuery, now: Date = new Date()) {
  await ensureCatalogue();
  const where = directoryWhere(q, now);
  const orderBy: Prisma.OpportunityOrderByWithRelationInput[] =
    q.sort === "newest"
      ? [{ createdAt: "desc" }, { title: "asc" }]
      : q.sort === "checked"
        ? [{ lastVerifiedAt: { sort: "desc", nulls: "last" } }, { title: "asc" }]
        : q.sort === "title"
          ? [{ title: "asc" }]
          : q.sort === "organiser"
            ? [{ organiserName: "asc" }, { title: "asc" }]
            : q.status === "closed"
        ? [{ closesAt: "desc" }]
        : [{ closesAt: { sort: "asc", nulls: "last" } }, { startsAt: { sort: "asc", nulls: "last" } }, { title: "asc" }];
  const [rows, total] = await Promise.all([
    db.opportunity.findMany({ where, orderBy, skip: (q.page - 1) * PAGE_SIZE, take: PAGE_SIZE }),
    db.opportunity.count({ where }),
  ]);
  return { items: rows.map((r) => toPublic(r, now)), total, page: q.page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

/**
 * Figures for the landing page. Area counts include listings filed under an
 * area as a second area too, so every area shows everything it holds:
 * `areaCounts` = open or opening soon, `areaTotals` = everything visible.
 */
export async function directoryStats(now: Date = new Date()) {
  await ensureCatalogue();
  const open = statusWhere("open", now);
  const soon = new Date(now.getTime() + 14 * 86_400_000);
  const recent = new Date(now.getTime() - RECHECK_DAYS * 86_400_000);
  const [byArea, openCount, verified, closingSoon, countries, checked] = await Promise.all([
    db.opportunity.findMany({
      where: VISIBLE,
      select: { area: true, areas: true, publishState: true, opensAt: true, closesAt: true, rolling: true, endsAt: true, startsAt: true },
    }),
    // Programmes with no published dates are "dates vary", not open, so they're left out of the count.
    db.opportunity.count({ where: { AND: [open, { OR: [{ rolling: true }, { closesAt: { not: null } }, { opensAt: { not: null } }, { startsAt: { not: null } }] }] } }),
    db.opportunity.count({ where: { AND: [open, { verification: "VERIFIED", lastVerifiedAt: { gte: new Date(now.getTime() - RECHECK_DAYS * 86_400_000) } }] } }),
    db.opportunity.count({ where: { AND: [open, { rolling: false, closesAt: { gte: now, lte: soon } }] } }),
    db.opportunity.findMany({ where: open, select: { eligibleCountries: true, fields: true, languages: true } }),
    // Every visible listing read from its official source in the last 30 days (by hand or automatically).
    db.opportunity.count({ where: { publishState: "PUBLISHED", lastVerifiedAt: { gte: recent } } }),
  ]);
  const areaCounts: Record<string, number> = Object.fromEntries(AREA_KEYS.map((k) => [k, 0]));
  const areaTotals: Record<string, number> = { ...areaCounts };
  for (const r of byArea) {
    const st = opportunityStatus(r, now);
    const undated = !r.rolling && !r.closesAt && !r.opensAt && !r.startsAt;
    for (const k of new Set([r.area, ...r.areas])) {
      if (!(k in areaTotals)) continue;
      areaTotals[k]++;
      if ((st === "OPEN" && !undated) || st === "UPCOMING") areaCounts[k]++;
    }
  }
  const worldwide = countries.some((c) => c.eligibleCountries.includes("WORLDWIDE") || c.eligibleCountries.length === 0);
  const countrySet = new Set(countries.flatMap((c) => c.eligibleCountries).filter((c) => c !== "WORLDWIDE"));
  // For the map: open listings that name each country, and how many are open to everyone.
  const countryCounts: Record<string, number> = {};
  let openToAll = 0;
  for (const c of countries) {
    if (c.eligibleCountries.length === 0 || c.eligibleCountries.includes("WORLDWIDE")) openToAll++;
    else for (const k of c.eligibleCountries) countryCounts[k] = (countryCounts[k] ?? 0) + 1;
  }
  // Subjects and languages offered as filter options: only values real listings use, so no option ever leads to nothing.
  const fieldList = [...new Set(countries.flatMap((c) => c.fields).map((f) => f.toLowerCase()).filter((f) => f && f !== "any"))].sort();
  const languageList = [...new Set(countries.flatMap((c) => c.languages).map((l) => l.toLowerCase()))].sort();
  return { areaCounts, areaTotals, open: openCount, verified, checked, closingSoon, countries: countrySet.size, worldwide, countryList: [...countrySet].sort(), fieldList, languageList, countryCounts, openToAll };
}

export async function getVisibleBySlug(slug: string) {
  await ensureCatalogue();
  return db.opportunity.findFirst({ where: { slug, ...VISIBLE } });
}

/** A few other open listings in the same area, for the detail page. */
export async function relatedOpportunities(o: Opportunity, now: Date = new Date()) {
  const rows = await db.opportunity.findMany({
    where: { AND: [statusWhere("open", now), { area: o.area }, { id: { not: o.id } }] },
    orderBy: [{ closesAt: { sort: "asc", nulls: "last" } }],
    take: 3,
  });
  return rows.map((r) => toPublic(r, now));
}

/** A slug no other listing uses: "title", then "title-2", "title-3"… */
export async function uniqueSlug(title: string, exceptId?: string): Promise<string> {
  const base = slugify(title) || "opportunity";
  for (let i = 1; i < 200; i++) {
    const slug = i === 1 ? base : `${base}-${i}`;
    const hit = await db.opportunity.findUnique({ where: { slug }, select: { id: true } });
    if (!hit || hit.id === exceptId) return slug;
  }
  return `${base}-${Date.now().toString(36)}`;
}

/** One audit-log row per checker action. Never stores a submitter's email. */
export async function auditDirectory(userId: string | null, action: string, entityId: string, metadata: Record<string, unknown>) {
  await db.auditLog.create({
    data: { userId, action, entityType: "KNOWLEDGE_DIRECTORY", entityId, metadata: JSON.stringify(metadata) },
  });
}

// ── Curated catalogue: automatic listing ────────────────────────────────────

const CATALOGUE_SOURCE = "Curated catalogue";
const LIVE_STATES_HUMAN_DECIDED = ["SUSPENDED", "REJECTED", "ARCHIVED"];
const AUTO_SUSPEND_PREFIX = "Suspended automatically";

async function catalogueSource() {
  const found = await db.directorySource.findFirst({ where: { name: CATALOGUE_SOURCE, kind: "CATALOGUE" } });
  if (found) return found;
  return db.directorySource.create({
    data: {
      name: CATALOGUE_SOURCE,
      homepage: "/directory",
      kind: "CATALOGUE",
      active: true,
      termsNote: "Facts taken from organisers' official pages; summaries in our own words.",
    },
  });
}

/**
 * Publishes the curated catalogue as Source-listed listings. Safe to run any
 * number of times. A person's decision always wins: listings a checker has
 * edited, verified, suspended, rejected or archived are left alone.
 */
export async function syncCatalogue(now: Date = new Date()) {
  const src = await catalogueSource();
  const checkedOn = new Date(`${CATALOGUE_CHECKED_ON}T12:00:00Z`);
  const keys = CATALOGUE.map((e) => e.key);
  const existing = await db.opportunity.findMany({ where: { starterKey: { in: keys } } });
  const byKey = new Map(existing.map((r) => [r.starterKey, r]));
  const out = { added: 0, updated: 0, unchanged: 0, skipped: 0, archived: 0 };
  const note = `Listed automatically from the curated catalogue. Facts checked on the organiser's pages on ${CATALOGUE_CHECKED_ON}.`;
  const fresh: { key: string; rec: ReturnType<typeof catalogueRecord>; fingerprint: string }[] = [];

  for (const entry of CATALOGUE) {
    const rec = catalogueRecord(entry);
    const fingerprint = opportunityFingerprint(rec.title, rec.organiserName, rec.closesAt, rec.rolling);
    const row = byKey.get(entry.key);
    if (!row) {
      fresh.push({ key: entry.key, rec, fingerprint });
      continue;
    }
    const untouchedStarter = row.publishState === "DRAFT" && !row.sourceId && !row.verifiedById;
    const ours = row.sourceId === src.id;
    // A link-check suspension is lifted once the catalogue has a new official link.
    const autoSuspendedAndFixed = ours && row.publishState === "SUSPENDED" && (row.checkNote ?? "").startsWith(AUTO_SUSPEND_PREFIX) && row.officialUrl !== rec.officialUrl;
    const editedByChecker = ours && src.lastOkAt !== null && row.updatedAt > src.lastOkAt;
    if (!(untouchedStarter || ours) || row.verification === "VERIFIED" || editedByChecker ||
        (LIVE_STATES_HUMAN_DECIDED.includes(row.publishState) && !autoSuspendedAndFixed)) {
      out.skipped++;
      continue;
    }
    if (row.publishState === "PUBLISHED" && sameAsCatalogue(row as unknown as Record<string, unknown>, rec)) {
      out.unchanged++;
      continue;
    }
    await db.opportunity.update({
      where: { id: row.id },
      data: { ...rec, fingerprint, sourceId: src.id, publishState: "PUBLISHED", verification: "SOURCE_LISTED", lastVerifiedAt: checkedOn, checkNote: note },
    });
    await auditDirectory(null, row.publishState === "PUBLISHED" ? "DIRECTORY_AUTO_UPDATE" : "DIRECTORY_AUTO_PUBLISH", row.id, { title: rec.title, source: CATALOGUE_SOURCE });
    out.updated++;
  }

  // New entries go in as a batch: hundreds of one-by-one inserts would be too slow for a page load.
  if (fresh.length) {
    const taken = new Set((await db.opportunity.findMany({ select: { slug: true } })).map((r) => r.slug));
    const rows = fresh.map(({ key, rec, fingerprint }) => {
      const base = slugify(rec.title) || "opportunity";
      let slug = base;
      for (let i = 2; taken.has(slug); i++) slug = `${base}-${i}`;
      taken.add(slug);
      return {
        ...rec, slug, starterKey: key, fingerprint, sourceId: src.id,
        publishState: "PUBLISHED" as const, verification: "SOURCE_LISTED" as const, lastVerifiedAt: checkedOn, checkNote: note,
      };
    });
    for (let i = 0; i < rows.length; i += 200) {
      // skipDuplicates: another server may be running the same sync at the same moment.
      await db.opportunity.createMany({ data: rows.slice(i, i + 200), skipDuplicates: true });
    }
    const created = await db.opportunity.findMany({
      where: { starterKey: { in: fresh.map((f) => f.key) }, sourceId: src.id },
      select: { id: true, title: true },
    });
    await db.auditLog.createMany({
      data: created.map((c) => ({
        userId: null, action: "DIRECTORY_AUTO_PUBLISH", entityType: "KNOWLEDGE_DIRECTORY", entityId: c.id,
        metadata: JSON.stringify({ title: c.title, source: CATALOGUE_SOURCE }),
      })),
    });
    out.added += created.length;
  }

  // Entries taken out of the catalogue leave the site (the record stays for the audit trail).
  const removed = await db.opportunity.findMany({
    where: { sourceId: src.id, publishState: "PUBLISHED", starterKey: { notIn: keys } },
    select: { id: true, title: true, updatedAt: true },
  });
  for (const r of removed) {
    if (src.lastOkAt && r.updatedAt > src.lastOkAt) continue;
    await db.opportunity.update({ where: { id: r.id }, data: { publishState: "ARCHIVED" } });
    await auditDirectory(null, "DIRECTORY_AUTO_ARCHIVE", r.id, { title: r.title, reason: "Removed from the curated catalogue" });
    out.archived++;
  }

  await db.directorySource.update({
    where: { id: src.id },
    data: { lastRunAt: now, lastOkAt: new Date(), lastError: null, itemsFound: CATALOGUE.length },
  });
  return out;
}

let ensured = false;
let ensuring: Promise<void> | null = null;
/**
 * Called by the public directory pages. Runs the catalogue sync once after a
 * catalogue update (or on a fresh database), so new listings appear without
 * waiting for the nightly job. Never throws: a failed sync must not break a page.
 */
export async function ensureCatalogue(): Promise<void> {
  if (ensured) return;
  ensuring ??= (async () => {
    try {
      const src = await db.directorySource.findFirst({ where: { name: CATALOGUE_SOURCE, kind: "CATALOGUE" }, select: { lastOkAt: true } });
      if (!src?.lastOkAt || src.lastOkAt < new Date(CATALOGUE_UPDATED)) await syncCatalogue();
      ensured = true;
    } catch (e) {
      console.error("[knowledge-directory] catalogue sync failed", e);
    } finally {
      ensuring = null;
    }
  })();
  await ensuring;
}

/** Is this HTTP status proof the page is gone? Only 404 and 410: sites often block robots with 403 or 429. */
export function isDeadLink(status: number): boolean {
  return status === 404 || status === 410;
}

/**
 * Nightly link check. Opens each live listing's official link; when the
 * organiser's page is clearly gone (404 or 410), the listing is suspended
 * with a public notice until someone checks it. Timeouts, network errors and
 * "access denied" answers are ignored, because they don't prove anything.
 */
export async function checkListingLinks({ budgetMs = 60_000, timeoutMs = 10_000 }: { budgetMs?: number; timeoutMs?: number } = {}) {
  const started = Date.now();
  const rows = await db.opportunity.findMany({ where: { publishState: "PUBLISHED" }, select: { id: true, title: true, officialUrl: true }, orderBy: { updatedAt: "asc" } });
  const out = { checked: 0, suspended: 0, inconclusive: 0 };
  for (const r of rows) {
    if (Date.now() - started > budgetMs) break;
    let status = 0;
    try {
      const res = await fetch(r.officialUrl, {
        method: "GET",
        redirect: "follow",
        signal: AbortSignal.timeout(timeoutMs),
        headers: { "user-agent": "Mozilla/5.0 (compatible; DirectoryLinkCheck/1.0)", accept: "text/html,*/*" },
      });
      status = res.status;
      await res.body?.cancel().catch(() => {});
    } catch {
      out.inconclusive++;
      continue;
    }
    out.checked++;
    if (!isDeadLink(status)) continue;
    const today = new Date().toISOString().slice(0, 10);
    await db.opportunity.update({
      where: { id: r.id },
      data: { publishState: "SUSPENDED", checkNote: `${AUTO_SUSPEND_PREFIX}: the official page returned ${status} on ${today}. Find the new page, update the link and publish again.` },
    });
    await auditDirectory(null, "DIRECTORY_AUTO_SUSPEND", r.id, { title: r.title, status, url: r.officialUrl });
    out.suspended++;
  }
  return out;
}
