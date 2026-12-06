/**
 * Automatic imports for the Knowledge Directory from official, open funding
 * services. Only sources with a public API and terms that allow reuse:
 *
 *  - EU Funding & Tenders Portal (European Commission): the portal's public
 *    search service. Commission content may be reused with credit
 *    (Commission Decision 2011/833/EU).
 *  - Grants.gov (US federal government): the public search API. US federal
 *    government information is in the public domain.
 *
 * Every listing is "Source-listed": read automatically, not checked by hand.
 * Titles, identifiers and dates come from the organiser; summaries are our own
 * short, factual wording. Dates are only stored when the organiser published
 * them. A person's decision always wins: listings a checker has edited,
 * verified, suspended, rejected or archived are never touched.
 */
import type { Opportunity, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { opportunityFingerprint, slugify, zonedToUtc } from "@/lib/knowledge-directory";
import { decodeEntities } from "@/lib/directories/importers/mappers";

const UA = "directory-sync/1.0";
export const IMPORT_PREFIX = "import:";

export type ImportSourceKey = "eu-ftp" | "grants-gov";

export const IMPORT_SOURCES: Record<ImportSourceKey, { name: string; homepage: string; feedUrl: string; termsNote: string; tz: string }> = {
  "eu-ftp": {
    name: "EU Funding & Tenders Portal",
    homepage: "https://ec.europa.eu/info/funding-tenders/opportunities/portal/",
    feedUrl: "https://api.tech.ec.europa.eu/search-api/prod/rest/search",
    termsNote: "European Commission content, reused with credit under Commission Decision 2011/833/EU. Read automatically through the portal's public search service.",
    tz: "Europe/Brussels",
  },
  "grants-gov": {
    name: "Grants.gov",
    homepage: "https://www.grants.gov/",
    feedUrl: "https://api.grants.gov/v1/api/search2",
    termsNote: "US federal government information (public domain). Read automatically through the public Grants.gov search API.",
    tz: "America/New_York",
  },
};

/** Which registry an imported listing came from, from its key. Null for everything else. */
export function importSourceOf(starterKey: string | null | undefined): ImportSourceKey | null {
  if (!starterKey?.startsWith(IMPORT_PREFIX)) return null;
  const k = starterKey.slice(IMPORT_PREFIX.length).split(":")[0];
  return k === "eu-ftp" || k === "grants-gov" ? k : null;
}

export type ImportedRecord = {
  key: string;
  title: string;
  summary: string;
  howToApply: string;
  area: string;
  areas: string[];
  subtype: string;
  organiserName: string;
  organiserUrl: string | null;
  officialUrl: string;
  sourceUrl: string;
  eligibilityNote: string;
  languages: string[];
  opensAt: Date | null;
  closesAt: Date | null;
  timezone: string;
};

const HOW_TO_APPLY = "Apply through the official page. Read the full call first: eligibility, budget and the exact closing time are set there.";
const ELIGIBILITY = "Set out on the official page. Check it before applying.";

function clean(s: unknown): string {
  return decodeEntities(String(s ?? "").replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
}

/** A published date → the start of that day in the organiser's zone, so a countdown never promises more time than there is. */
function dayStart(date: string | null | undefined, tz: string): Date | null {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const d = zonedToUtc(`${date}T00:00`, tz);
  return Number.isNaN(d.getTime()) ? null : d;
}

// ── EU Funding & Tenders Portal ─────────────────────────────────────────────

/** Programme names by the first part of an EU call identifier. Unknown prefixes fall back to a plain label. */
const EU_PROGRAMMES: Record<string, string> = {
  HORIZON: "Horizon Europe", ERC: "Horizon Europe (European Research Council)", MSCA: "Horizon Europe (Marie Skłodowska-Curie Actions)",
  EIC: "Horizon Europe (European Innovation Council)", EURATOM: "Euratom Research and Training", RFCS: "Research Fund for Coal and Steel",
  ERASMUS: "Erasmus+", ESC: "European Solidarity Corps", CREA: "Creative Europe", CERV: "Citizens, Equality, Rights and Values",
  DIGITAL: "Digital Europe", CEF: "Connecting Europe Facility", LIFE: "LIFE Programme", EU4H: "EU4Health", SMP: "Single Market Programme",
  EMFAF: "European Maritime, Fisheries and Aquaculture Fund", AGRIP: "Agricultural promotion", JUST: "Justice Programme",
  ISF: "Internal Security Fund", AMIF: "Asylum, Migration and Integration Fund", BMVI: "Border Management and Visa Instrument",
  UCPM: "Union Civil Protection Mechanism", EDF: "European Defence Fund", I3: "Interregional Innovation Investments",
  SOCPL: "Social prerogative and specific competencies", PPPA: "Pilot projects and preparatory actions", IMREG: "Information measures (regional policy)",
  RENEWFM: "Renewable Energy Financing Mechanism", INNOVFUND: "Innovation Fund", EUBA: "EU Bodies and Agencies", ESF: "European Social Fund+",
  JTM: "Just Transition Mechanism", NDICI: "Global Europe", PERI: "Pericles IV", ECCC: "European Cybersecurity Competence Centre",
};

/** Extra Knowledge Directory areas a programme also belongs to (the main area is always research funding). */
const EU_AREAS: Record<string, string[]> = {
  ERASMUS: ["mobility"], ESC: ["social-impact"], MSCA: ["mobility"], EIC: ["entrepreneurship"], SMP: ["entrepreneurship"],
  DIGITAL: ["digital"], CERV: ["social-impact", "inclusion"], EU4H: ["social-impact"], CREA: ["social-impact"],
};

export function euProgramme(identifier: string): { name: string; prefix: string } {
  const prefix = identifier.split(/[-_]/)[0]?.toUpperCase() ?? "";
  return { prefix, name: EU_PROGRAMMES[prefix] ?? "EU funding programme" };
}

type EuResult = { url?: string; metadata?: Record<string, unknown[] | undefined> };

/** One EU topic (open or forthcoming) → a listing, or null when key facts are missing. */
export function mapEuTopic(r: EuResult, now: Date = new Date()): ImportedRecord | null {
  const m = r.metadata ?? {};
  const first = (k: string) => clean((m[k] as unknown[] | undefined)?.[0]);
  const identifier = first("identifier");
  const title = first("title");
  const url = first("url") || clean(r.url);
  if (!identifier || !title || !/^https:\/\/ec\.europa\.eu\//.test(url)) return null;
  const tz = IMPORT_SOURCES["eu-ftp"].tz;
  // Several cut-offs: the next one still ahead, else the last one published.
  const deadlines = ((m.deadlineDate as unknown[] | undefined) ?? [])
    .map((d) => dayStart(String(d).slice(0, 10), tz))
    .filter((d): d is Date => !!d)
    .sort((a, b) => a.getTime() - b.getTime());
  const closesAt = deadlines.find((d) => d.getTime() >= now.getTime()) ?? deadlines.at(-1) ?? null;
  const opensAt = dayStart(first("startDate").slice(0, 10), tz);
  const { name: programme, prefix } = euProgramme(identifier);
  const call = first("callTitle");
  const multiple = deadlines.length > 1 ? " This call has more than one cut-off date; the next one is shown." : "";
  return {
    key: `${IMPORT_PREFIX}eu-ftp:${identifier}`,
    title: title.slice(0, 300),
    summary: `An EU funding call under ${programme}, published by the European Commission on the EU Funding & Tenders Portal as topic ${identifier}${call && call !== title ? ` (call: ${call.slice(0, 160)})` : ""}.${multiple} Eligibility, budget and the exact closing time are on the official topic page.`,
    howToApply: HOW_TO_APPLY,
    area: "research",
    areas: EU_AREAS[prefix] ?? [],
    subtype: `Funding call · ${programme}`,
    organiserName: "European Commission",
    organiserUrl: "https://commission.europa.eu/",
    officialUrl: url,
    sourceUrl: url,
    eligibilityNote: ELIGIBILITY,
    languages: ["en"],
    opensAt,
    closesAt,
    timezone: tz,
  };
}

async function fetchJson(url: string, init: RequestInit, timeoutMs = 30_000): Promise<unknown> {
  const res = await fetch(url, { ...init, headers: { "user-agent": UA, accept: "application/json", ...(init.headers ?? {}) }, signal: AbortSignal.timeout(timeoutMs), cache: "no-store" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

const EU_PAGE = 100;
const EU_MAX = 3000;

/** Every open and forthcoming EU topic (calls for proposals), page by page. */
export async function fetchEuTopics(deadline: number): Promise<{ items: EuResult[]; complete: boolean }> {
  const items: EuResult[] = [];
  const query = JSON.stringify({ bool: { must: [{ terms: { type: ["1"] } }, { terms: { status: ["31094501", "31094502"] } }] } });
  for (let page = 1; items.length < EU_MAX; page++) {
    if (Date.now() > deadline) return { items, complete: false };
    const form = new FormData();
    form.append("query", new Blob([query], { type: "application/json" }));
    form.append("languages", new Blob(['["en"]'], { type: "application/json" }));
    const u = `${IMPORT_SOURCES["eu-ftp"].feedUrl}?apiKey=SEDIA&text=***&pageSize=${EU_PAGE}&pageNumber=${page}`;
    const data = (await fetchJson(u, { method: "POST", body: form })) as { totalResults?: number; results?: EuResult[] };
    const got = data.results ?? [];
    items.push(...got);
    if (got.length < EU_PAGE || items.length >= (data.totalResults ?? 0)) return { items, complete: true };
  }
  return { items, complete: false };
}

// ── Grants.gov ──────────────────────────────────────────────────────────────

type GrantsHit = { id?: string | number; number?: string; title?: string; agency?: string; agencyCode?: string; openDate?: string; closeDate?: string; oppStatus?: string };

/** "MM/DD/YYYY" → "YYYY-MM-DD", or null. */
export function usDate(s: string | undefined): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec((s ?? "").trim());
  return m ? `${m[3]}-${m[1]}-${m[2]}` : null;
}

/** One posted Grants.gov opportunity → a listing, or null when key facts are missing. */
export function mapGrantsGov(h: GrantsHit): ImportedRecord | null {
  const id = clean(h.id);
  const title = clean(h.title);
  const number = clean(h.number);
  if (!/^\d+$/.test(id) || !title) return null;
  const tz = IMPORT_SOURCES["grants-gov"].tz;
  const agency = clean(h.agency) || "US federal agency";
  const url = `https://www.grants.gov/search-results-detail/${id}`;
  return {
    key: `${IMPORT_PREFIX}grants-gov:${id}`,
    title: title.slice(0, 300),
    summary: `A US federal funding opportunity from ${agency}${number ? `, listed on Grants.gov as ${number}` : ", listed on Grants.gov"}. Eligibility, award amounts and the exact closing time are in the official notice.`,
    howToApply: HOW_TO_APPLY,
    area: "research",
    areas: [],
    subtype: "Funding call · US federal",
    organiserName: agency,
    organiserUrl: null,
    officialUrl: url,
    sourceUrl: url,
    eligibilityNote: ELIGIBILITY,
    languages: ["en"],
    opensAt: dayStart(usDate(h.openDate), tz),
    closesAt: dayStart(usDate(h.closeDate), tz),
    timezone: tz,
  };
}

const GG_PAGE = 250;
const GG_MAX = 5000;

/** Every currently posted Grants.gov opportunity, page by page. */
export async function fetchGrantsGov(deadline: number): Promise<{ items: GrantsHit[]; complete: boolean }> {
  const items: GrantsHit[] = [];
  for (let start = 0; start < GG_MAX; start += GG_PAGE) {
    if (Date.now() > deadline) return { items, complete: false };
    const data = (await fetchJson(IMPORT_SOURCES["grants-gov"].feedUrl, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ rows: GG_PAGE, startRecordNum: start, oppStatuses: "posted" }),
    })) as { data?: { hitCount?: number; oppHits?: GrantsHit[] } };
    const got = data.data?.oppHits ?? [];
    items.push(...got);
    if (got.length < GG_PAGE || items.length >= (data.data?.hitCount ?? 0)) return { items, complete: true };
  }
  return { items, complete: false };
}

// ── Writing to the directory ────────────────────────────────────────────────

const HUMAN_STATES = ["SUSPENDED", "REJECTED", "ARCHIVED"];
const GONE_NOTE = "Archived automatically: no longer listed by the source.";

async function sourceRow(key: ImportSourceKey) {
  const s = IMPORT_SOURCES[key];
  const found = await db.directorySource.findFirst({ where: { name: s.name, kind: "JSON" } });
  if (found) return found;
  return db.directorySource.create({ data: { name: s.name, homepage: s.homepage, feedUrl: s.feedUrl, kind: "JSON", active: true, termsNote: s.termsNote } });
}

/** A slug that can't clash with another import: the title plus the source's own id. */
export function importSlug(rec: Pick<ImportedRecord, "title" | "key">): string {
  const id = slugify(rec.key.split(":").slice(2).join("-")).slice(0, 40);
  return `${slugify(rec.title).slice(0, 70).replace(/-+$/, "")}-${id}`.replace(/^-+/, "");
}

function changed(row: Opportunity, rec: ImportedRecord, fingerprint: string): boolean {
  return row.title !== rec.title || row.summary !== rec.summary || row.officialUrl !== rec.officialUrl || row.fingerprint !== fingerprint ||
    row.opensAt?.getTime() !== rec.opensAt?.getTime() || row.subtype !== rec.subtype || row.organiserName !== rec.organiserName;
}

export type ImportResult = { source: ImportSourceKey; found: number; added: number; updated: number; unchanged: number; skipped: number; archived: number; complete: boolean; error?: string };

/** Writes one source's listings. Only archives missing listings when the whole source was read. */
export async function applyImport(key: ImportSourceKey, recs: ImportedRecord[], complete: boolean, now: Date = new Date()): Promise<ImportResult> {
  const src = await sourceRow(key);
  const out: ImportResult = { source: key, found: recs.length, added: 0, updated: 0, unchanged: 0, skipped: 0, archived: 0, complete };
  const prefix = `${IMPORT_PREFIX}${key}:`;
  const existing = await db.opportunity.findMany({ where: { starterKey: { startsWith: prefix } } });
  const byKey = new Map(existing.map((r) => [r.starterKey!, r]));
  const note = `Read automatically from ${IMPORT_SOURCES[key].name} on ${now.toISOString().slice(0, 10)}. Not checked by hand.`;

  const fresh: Prisma.OpportunityCreateManyInput[] = [];
  const unchangedIds: string[] = [];
  for (const rec of recs) {
    const fingerprint = opportunityFingerprint(rec.title, rec.organiserName, rec.closesAt, false);
    const row = byKey.get(rec.key);
    const { key: starterKey, ...data } = rec;
    if (!row) {
      fresh.push({ ...data, slug: importSlug(rec), starterKey, fingerprint, sourceId: src.id, publishState: "PUBLISHED", verification: "SOURCE_LISTED", lastVerifiedAt: now, checkNote: note });
      continue;
    }
    const editedByChecker = src.lastOkAt !== null && row.updatedAt > src.lastOkAt;
    const humanDecided = HUMAN_STATES.includes(row.publishState) && row.checkNote !== GONE_NOTE;
    if (row.sourceId !== src.id || row.verification === "VERIFIED" || humanDecided || editedByChecker) { out.skipped++; continue; }
    if (!changed(row, rec, fingerprint) && row.closesAt?.getTime() === rec.closesAt?.getTime() && row.publishState === "PUBLISHED") {
      out.unchanged++;
      unchangedIds.push(row.id);
      continue;
    }
    await db.opportunity.update({ where: { id: row.id }, data: { ...data, fingerprint, publishState: "PUBLISHED", lastVerifiedAt: now, checkNote: note } });
    out.updated++;
  }
  // Read again today with nothing changed: still record the read, so "Last read"
  // on the page tells the truth about when the source was last checked.
  for (let i = 0; i < unchangedIds.length; i += 1000) {
    await db.opportunity.updateMany({ where: { id: { in: unchangedIds.slice(i, i + 1000) } }, data: { lastVerifiedAt: now, checkNote: note } });
  }
  for (let i = 0; i < fresh.length; i += 200) {
    const r = await db.opportunity.createMany({ data: fresh.slice(i, i + 200), skipDuplicates: true });
    out.added += r.count;
  }

  // A call that disappeared from the source before its deadline was withdrawn
  // or moved: take it off the live directory rather than show stale facts.
  if (complete) {
    const seen = new Set(recs.map((r) => r.key));
    const gone = existing.filter((r) => !seen.has(r.starterKey!) && r.sourceId === src.id && r.publishState === "PUBLISHED" && r.verification !== "VERIFIED" &&
      (!r.closesAt || r.closesAt.getTime() > now.getTime()));
    if (gone.length) {
      const res = await db.opportunity.updateMany({ where: { id: { in: gone.map((g) => g.id) } }, data: { publishState: "ARCHIVED", checkNote: GONE_NOTE } });
      out.archived = res.count;
    }
  }
  await db.directorySource.update({ where: { id: src.id }, data: { lastRunAt: now, lastOkAt: new Date(), lastError: null, itemsFound: recs.length } });
  return out;
}

/** Reads every import source within a time budget and writes the results. Never throws. */
export async function syncFundingImports({ budgetMs = 150_000 }: { budgetMs?: number } = {}): Promise<ImportResult[]> {
  const deadline = Date.now() + budgetMs;
  const now = new Date();
  const jobs: [ImportSourceKey, () => Promise<ImportedRecord[] | { recs: ImportedRecord[]; complete: boolean }>][] = [
    ["eu-ftp", async () => { const { items, complete } = await fetchEuTopics(deadline); return { recs: items.map((r) => mapEuTopic(r, now)).filter((r): r is ImportedRecord => !!r), complete }; }],
    ["grants-gov", async () => { const { items, complete } = await fetchGrantsGov(deadline); return { recs: items.map(mapGrantsGov).filter((r): r is ImportedRecord => !!r), complete }; }],
  ];
  const results: ImportResult[] = [];
  for (const [key, run] of jobs) {
    try {
      const got = await run();
      const { recs, complete } = Array.isArray(got) ? { recs: got, complete: true } : got;
      // De-duplicate within one read (the same topic can appear twice across pages).
      const unique = [...new Map(recs.map((r) => [r.key, r])).values()];
      results.push(await applyImport(key, unique, complete, now));
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      results.push({ source: key, found: 0, added: 0, updated: 0, unchanged: 0, skipped: 0, archived: 0, complete: false, error: msg });
      await db.directorySource.updateMany({ where: { name: IMPORT_SOURCES[key].name, kind: "JSON" }, data: { lastRunAt: now, lastError: msg.slice(0, 500) } }).catch(() => {});
    }
  }
  return results;
}

const IMPORT_INTERVAL_MS = 20 * 60 * 60 * 1000;
const RETRY_AFTER_MS = 30 * 60 * 1000;

/**
 * Called after a directory page is sent: runs the imports at most once every
 * 20 hours (and straight away on a fresh database), so new calls appear
 * without anyone having to start a job. A database row is the lock, so two
 * visitors at once never run it twice. Never throws.
 */
export async function autoImportIfDue(budgetMs = 120_000): Promise<void> {
  try {
    const now = new Date();
    const cutoff = new Date(now.getTime() - IMPORT_INTERVAL_MS);
    // Due when the last successful import is 20 hours old. A run that was cut off
    // (no success recorded) is tried again after 30 minutes, not 20 hours.
    const retryAfter = new Date(now.getTime() - RETRY_AFTER_MS);
    const claimed = await db.directorySyncState.updateMany({
      where: { key: "KD_IMPORT", AND: [{ OR: [{ lastOkAt: null }, { lastOkAt: { lt: cutoff } }] }, { OR: [{ lastRunAt: null }, { lastRunAt: { lt: retryAfter } }] }] },
      data: { lastRunAt: now },
    });
    if (claimed.count === 0) {
      const created = await db.directorySyncState.createMany({ data: [{ key: "KD_IMPORT", lastRunAt: now }], skipDuplicates: true });
      if (created.count === 0) return;
    }
    const results = await syncFundingImports({ budgetMs });
    const added = results.reduce((n, r) => n + r.added, 0);
    await db.directorySyncState.update({
      where: { key: "KD_IMPORT" },
      data: { lastOkAt: new Date(), imported: { increment: added }, lastError: results.filter((r) => r.error).map((r) => `${r.source}: ${r.error}`).join("; ").slice(0, 500) || null },
    });
  } catch (e) {
    console.error("[knowledge-directory] automatic import failed", e);
  }
}
