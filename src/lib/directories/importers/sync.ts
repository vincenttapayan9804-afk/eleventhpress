/**
 * Daily import from the open registries into the Global Directories.
 *
 * Each job reads a few pages of one registry's official API and saves them,
 * then records where it stopped (DirectorySyncState), so the next day's run
 * carries on. When a job reaches its cap it starts again from the top, which
 * refreshes what is already listed. Every job runs within a time budget so
 * the daily cron finishes in time; a failing registry never stops the others.
 */
import { db } from "@/lib/db";
import { saveImported, ensureStarters } from "../server";
import { DOAJ_SUBJECTS, ROR_JOBS, WIKIDATA_JOBS, mapDoaj, mapOpenAire, mapOpenAlexPublisher, mapRe3, mapRor, mapWikidata, parseRe3List, retiredRe3Id, wikidataQuery, type ImportedRecord } from "./mappers";
import { ISO2_CODES } from "./iso3";

const UA = "directory-sync/1.0";
const TIMEOUT_MS = 20_000;

async function get(url: string, accept = "application/json"): Promise<Response> {
  const res = await fetch(url, { headers: { "User-Agent": UA, Accept: accept }, signal: AbortSignal.timeout(TIMEOUT_MS), cache: "no-store" });
  if (!res.ok) throw new Error(`${new URL(url).host}: HTTP ${res.status}`);
  return res;
}

interface Step {
  records: ImportedRecord[];
  /** Cursor for the next step, or 0 to start again from the top. */
  next: number;
}

interface Job {
  key: string;
  /** Steps (pages or batches) per daily run. */
  stepsPerRun: number;
  step: (cursor: number) => Promise<Step>;
}

const ROR_MAX_PAGES = 100; // 2,000 organisations per type, refreshed in turn

let re3Ids: string[] | null = null;
async function re3List(): Promise<string[]> {
  re3Ids ??= parseRe3List(await (await get("https://www.re3data.org/api/v1/repositories", "application/xml")).text());
  return re3Ids;
}

/** Wikidata returns a whole class in one query; it is kept for the run and saved in slices. */
const wikidataCache = new Map<string, ImportedRecord[]>();
async function wikidataClass(job: (typeof WIKIDATA_JOBS)[number]): Promise<ImportedRecord[]> {
  let recs = wikidataCache.get(job.qid);
  if (!recs) {
    const url = `https://query.wikidata.org/sparql?query=${encodeURIComponent(wikidataQuery(job.qid))}`;
    const data = (await (await get(url, "application/sparql-results+json")).json()) as { results?: { bindings?: Parameters<typeof mapWikidata>[0] } };
    recs = mapWikidata(data.results?.bindings ?? [], job).sort((a, b) => a.sourceId.localeCompare(b.sourceId));
    wikidataCache.set(job.qid, recs);
  }
  return recs;
}

const WIKIDATA_SLICE = 150;
const OPENAIRE_PAGE = 100;
const OPENAIRE_MAX_PAGES = 20; // up to 2,000 repositories per country

export const JOBS: Job[] = [
  ...ROR_JOBS.map((job): Job => ({
    key: `ROR:${job.key}`,
    stepsPerRun: 10,
    step: async (cursor) => {
      const page = cursor + 1;
      const data = (await (await get(`https://api.ror.org/v2/organizations?filter=types:${job.key},status:active&page=${page}`)).json()) as { items?: unknown[]; number_of_results?: number };
      const items = data.items ?? [];
      const last = items.length === 0 || page >= ROR_MAX_PAGES || page * 20 >= (data.number_of_results ?? 0);
      return { records: items.map((o) => mapRor(o as Parameters<typeof mapRor>[0], job)).filter((r): r is ImportedRecord => !!r), next: last ? 0 : cursor + 1 };
    },
  })),
  {
    key: "RE3DATA",
    stepsPerRun: 12, // 12 batches of 10 repositories
    step: async (cursor) => {
      const ids = await re3List();
      const batch = ids.slice(cursor, cursor + 10);
      const xmls = await Promise.all(batch.map((id) => get(`https://www.re3data.org/api/v1/repository/${id}`, "application/xml").then((r) => r.text()).catch(() => "")));
      const next = cursor + 10 >= ids.length ? 0 : cursor + 10;
      const retired = xmls.map((x) => (x ? retiredRe3Id(x) : null)).filter((x): x is string => !!x);
      if (retired.length) {
        await db.directoryRecord.updateMany({ where: { source: "RE3DATA", sourceId: { in: retired }, hidden: false }, data: { hidden: true, hiddenReason: "re3data says this repository has closed or moved" } });
      }
      return { records: xmls.map((x) => (x ? mapRe3(x) : null)).filter((r): r is ImportedRecord => !!r), next };
    },
  },
  {
    key: "DOAJ",
    stepsPerRun: 6, // 6 pages of 50 journals; 20 pages (DOAJ's 1,000-result limit) per subject class
    step: async (cursor) => {
      const subject = DOAJ_SUBJECTS[Math.floor(cursor / 20) % DOAJ_SUBJECTS.length];
      const page = (cursor % 20) + 1;
      const q = encodeURIComponent(`bibjson.subject.code:${subject}`);
      const data = (await (await get(`https://doaj.org/api/search/journals/${q}?page=${page}&pageSize=50`)).json()) as { results?: unknown[]; total?: number };
      const results = data.results ?? [];
      const subjectDone = results.length < 50 || page * 50 >= Math.min(data.total ?? 0, 1000);
      const nextSubjectStart = (Math.floor(cursor / 20) + 1) * 20;
      const next = subjectDone ? (nextSubjectStart >= DOAJ_SUBJECTS.length * 20 ? 0 : nextSubjectStart) : cursor + 1;
      return { records: results.map((j) => mapDoaj(j as Parameters<typeof mapDoaj>[0])).filter((r): r is ImportedRecord => !!r), next };
    },
  },
  {
    key: "OPENALEX:publishers",
    stepsPerRun: 2, // 2 pages of 200 publishers, largest first
    step: async (cursor) => {
      const page = cursor + 1;
      const data = (await (await get(`https://api.openalex.org/publishers?filter=hierarchy_level:0&sort=works_count:desc&per-page=200&page=${page}`)).json()) as { results?: unknown[] };
      const results = data.results ?? [];
      return { records: results.map((p) => mapOpenAlexPublisher(p as Parameters<typeof mapOpenAlexPublisher>[0])).filter((r): r is ImportedRecord => !!r), next: results.length < 200 || page >= 10 ? 0 : cursor + 1 };
    },
  },
  {
    // Cursor: class index × 100,000 + offset into that class's organisations.
    key: "WIKIDATA",
    stepsPerRun: 8, // 8 slices of 150 organisations
    step: async (cursor) => {
      const i = Math.floor(cursor / 100_000) % WIKIDATA_JOBS.length;
      const offset = cursor % 100_000;
      const all = await wikidataClass(WIKIDATA_JOBS[i]);
      const end = offset + WIKIDATA_SLICE;
      const next = end < all.length ? i * 100_000 + end : i + 1 < WIKIDATA_JOBS.length ? (i + 1) * 100_000 : 0;
      return { records: all.slice(offset, end), next };
    },
  },
  {
    // Cursor: country index × 100 + page index. OpenAIRE records carry no country, so each country is asked for in turn.
    key: "OPENAIRE",
    stepsPerRun: 10,
    step: async (cursor) => {
      const ci = Math.floor(cursor / 100) % ISO2_CODES.length;
      const page = (cursor % 100) + 1;
      const country = ISO2_CODES[ci];
      const data = (await (await get(`https://api.openaire.eu/graph/v3/datasources?eoscdatasourcetype=Repository&country=${country}&pageSize=${OPENAIRE_PAGE}&page=${page}`)).json()) as { header?: { numFound?: number }; results?: unknown[] };
      const results = data.results ?? [];
      const countryDone = results.length < OPENAIRE_PAGE || page * OPENAIRE_PAGE >= (data.header?.numFound ?? 0) || page >= OPENAIRE_MAX_PAGES;
      const next = countryDone ? (ci + 1 < ISO2_CODES.length ? (ci + 1) * 100 : 0) : cursor + 1;
      return { records: results.map((d) => mapOpenAire(d as Parameters<typeof mapOpenAire>[0], country)).filter((r): r is ImportedRecord => !!r), next };
    },
  },
];

export interface JobResult { key: string; steps: number; added: number; updated: number; skipped: number; cursor: number; error?: string }

/** Runs every job (or the named ones) within `budgetMs`, sharing the time fairly. */
export async function runDirectorySync({ budgetMs = 120_000, only }: { budgetMs?: number; only?: string[] } = {}): Promise<JobResult[]> {
  await ensureStarters();
  const jobs = only ? JOBS.filter((j) => only.some((o) => j.key.startsWith(o))) : JOBS;
  const deadline = Date.now() + budgetMs;
  const perJob = budgetMs / Math.max(1, jobs.length);
  const results: JobResult[] = [];
  for (const [i, job] of jobs.entries()) {
    const jobDeadline = Math.min(deadline, Date.now() + perJob * 1.5, deadline - (jobs.length - i - 1) * perJob * 0.5);
    const state = await db.directorySyncState.findUnique({ where: { key: job.key } });
    let cursor = state?.cursor ?? 0;
    const r: JobResult = { key: job.key, steps: 0, added: 0, updated: 0, skipped: 0, cursor };
    try {
      while (r.steps < job.stepsPerRun && Date.now() < jobDeadline) {
        const s = await job.step(cursor);
        const saved = await saveImported(s.records);
        r.added += saved.added; r.updated += saved.updated; r.skipped += saved.skipped;
        r.steps++;
        cursor = s.next;
        if (cursor === 0) break; // reached the end: start again tomorrow
      }
    } catch (e) {
      r.error = e instanceof Error ? e.message : String(e);
    }
    r.cursor = cursor;
    const now = new Date();
    await db.directorySyncState.upsert({
      where: { key: job.key },
      update: { cursor, lastRunAt: now, ...(r.error ? { lastError: r.error } : { lastOkAt: now, lastError: null }), imported: { increment: r.added } },
      create: { key: job.key, cursor, lastRunAt: now, ...(r.error ? { lastError: r.error } : { lastOkAt: now }), imported: r.added },
    });
    results.push(r);
  }
  return results;
}

// ── Self-starting import ────────────────────────────────────────────────────

/** While the directories are still filling up, import every 15 minutes; afterwards once a day (the cron also runs daily). */
const FILL_TARGET = 6_000;
const FILL_INTERVAL_MS = 15 * 60_000;
const DAILY_INTERVAL_MS = 20 * 60 * 60_000;

/**
 * Starts an import if one is due, so the directories fill and refresh
 * without anyone pressing a button. Pages call it after they have been
 * sent (next/server `after`), so visitors never wait for it. A row in
 * DirectorySyncState works as a lock: only one run starts per interval,
 * however many pages are opened at once.
 */
export async function autoSyncIfDue(budgetMs = 180_000): Promise<void> {
  try {
    const imported = await db.directoryRecord.count({ where: { NOT: { source: "CURATED" } } });
    const now = new Date();
    const cutoff = new Date(now.getTime() - (imported < FILL_TARGET ? FILL_INTERVAL_MS : DAILY_INTERVAL_MS));
    // Due when the last finished run is old enough; a run that was cut off is tried again after 15 minutes.
    const retryAfter = new Date(now.getTime() - FILL_INTERVAL_MS);
    const claimed = await db.directorySyncState.updateMany({
      where: { key: "AUTO", AND: [{ OR: [{ lastOkAt: null }, { lastOkAt: { lt: cutoff } }] }, { OR: [{ lastRunAt: null }, { lastRunAt: { lt: retryAfter } }] }] },
      data: { lastRunAt: now },
    });
    if (claimed.count === 0) {
      const created = await db.directorySyncState.createMany({ data: [{ key: "AUTO", lastRunAt: now }], skipDuplicates: true });
      if (created.count === 0) return; // already ran recently, or another page claimed it a moment ago
    }
    const results = await runDirectorySync({ budgetMs });
    const added = results.reduce((n, r) => n + r.added, 0);
    await db.directorySyncState.update({ where: { key: "AUTO" }, data: { lastOkAt: new Date(), imported: { increment: added }, lastError: results.filter((r) => r.error).map((r) => `${r.key}: ${r.error}`).join("; ").slice(0, 500) || null } });
  } catch (e) {
    console.error("[directories] background import failed", e);
  }
}
