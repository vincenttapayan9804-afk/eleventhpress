/**
 * Database side of the Open International Knowledge Directory. Rules live in
 * knowledge-directory.ts (pure, tested); this file only reads and writes.
 */
import type { Opportunity, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import {
  AREA_KEYS, PAGE_SIZE, RECHECK_DAYS, completeness, daysLeft, missingFields, needsRecheck, opportunityStatus, slugify,
  type DirectoryQuery, type OpportunityStatus,
} from "@/lib/knowledge-directory";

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
  const where = directoryWhere(q, now);
  const orderBy: Prisma.OpportunityOrderByWithRelationInput[] =
    q.sort === "newest"
      ? [{ createdAt: "desc" }]
      : q.status === "closed"
        ? [{ closesAt: "desc" }]
        : [{ closesAt: { sort: "asc", nulls: "last" } }, { startsAt: { sort: "asc", nulls: "last" } }, { title: "asc" }];
  const [rows, total] = await Promise.all([
    db.opportunity.findMany({ where, orderBy, skip: (q.page - 1) * PAGE_SIZE, take: PAGE_SIZE }),
    db.opportunity.count({ where }),
  ]);
  return { items: rows.map((r) => toPublic(r, now)), total, page: q.page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

/** Open listings per area (main area only) and overall figures for the landing page. */
export async function directoryStats(now: Date = new Date()) {
  const open = statusWhere("open", now);
  const soon = new Date(now.getTime() + 14 * 86_400_000);
  const [byArea, openCount, verified, closingSoon, countries] = await Promise.all([
    db.opportunity.groupBy({ by: ["area"], where: open, _count: { _all: true } }),
    db.opportunity.count({ where: open }),
    db.opportunity.count({ where: { AND: [open, { verification: "VERIFIED", lastVerifiedAt: { gte: new Date(now.getTime() - RECHECK_DAYS * 86_400_000) } }] } }),
    db.opportunity.count({ where: { AND: [open, { rolling: false, closesAt: { gte: now, lte: soon } }] } }),
    db.opportunity.findMany({ where: open, select: { eligibleCountries: true } }),
  ]);
  const areaCounts: Record<string, number> = Object.fromEntries(AREA_KEYS.map((k) => [k, 0]));
  for (const r of byArea) areaCounts[r.area] = r._count._all;
  const worldwide = countries.some((c) => c.eligibleCountries.includes("WORLDWIDE") || c.eligibleCountries.length === 0);
  const countrySet = new Set(countries.flatMap((c) => c.eligibleCountries).filter((c) => c !== "WORLDWIDE"));
  return { areaCounts, open: openCount, verified, closingSoon, countries: countrySet.size, worldwide, countryList: [...countrySet].sort() };
}

export async function getVisibleBySlug(slug: string) {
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
export async function auditDirectory(userId: string, action: string, entityId: string, metadata: Record<string, unknown>) {
  await db.auditLog.create({
    data: { userId, action, entityType: "KNOWLEDGE_DIRECTORY", entityId, metadata: JSON.stringify(metadata) },
  });
}
