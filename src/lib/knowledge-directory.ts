/**
 * Open International Knowledge Directory: taxonomy, rules and pure helpers.
 *
 * One record per opportunity (prisma `Opportunity`). Everything here is pure
 * and tested in knowledge-directory.test.ts; database access is in knowledge-directory-server.ts.
 *
 * Trust rules enforced in code, not left to habit:
 *  - "Officially verified" needs a complete listing, an evidence link and a
 *    person (verifyIssues()). Jobs and public submissions can never set it.
 *  - Status (open, upcoming, closed, suspended) is calculated from the dates,
 *    never typed, so an expired listing can never show as open.
 *  - Listing does not mean endorsement; directoryDisclaimer() says so on every
 *    page that shows listings.
 */
import { z } from "zod";

// ── Areas ───────────────────────────────────────────────────────────────────

export interface DirectoryArea {
  key: string;
  /** Kept in English here; the interface translates by key (messages: directory.areas.<key>). */
  label: string;
  short: string;
  subtypes: string[];
  /** One of the four areas the first checked listings go into. */
  launch: boolean;
}

export const DIRECTORY_AREAS: readonly DirectoryArea[] = [
  { key: "scholarships", label: "Global Scholarships & Educational Funding", short: "Scholarships", launch: true,
    subtypes: ["Fully funded scholarship", "Partial scholarship or tuition grant", "Research grant or fellowship", "Undergraduate or postgraduate funding", "Doctoral or postdoctoral funding", "Student financial assistance", "Travel or exchange grant", "Institutional sponsorship"] },
  { key: "events", label: "Global Events, Conferences & Summits", short: "Events", launch: true,
    subtypes: ["International conference", "Academic or scientific congress", "Industry summit", "Research symposium", "Global forum or assembly", "Free webinar", "Public lecture", "Virtual or hybrid event", "Youth or leadership summit"] },
  { key: "free-learning", label: "Free Education & Open Learning", short: "Free learning", launch: true,
    subtypes: ["Free online course", "Open educational resource", "Free textbook or learning material", "Open university resource", "MOOC", "Free academic lecture", "Self-paced programme", "Public educational repository"] },
  { key: "research", label: "Research Grants & Scientific Opportunities", short: "Research grants", launch: true,
    subtypes: ["Research funding call", "Research fellowship", "Visiting researcher post", "Research collaboration", "Research competition", "Open-access research", "Research dataset", "Research infrastructure access", "Interdisciplinary opportunity"] },
  { key: "professional", label: "Professional Development & Continuing Education", short: "Professional development", launch: false,
    subtypes: ["Free professional seminar", "Workshop or masterclass", "Continuing professional development", "Skills programme", "Executive education", "Professional mentorship", "Career advancement programme", "Leadership development"] },
  { key: "careers", label: "Global Careers, Internships & Employment", short: "Careers", launch: false,
    subtypes: ["Internship", "Graduate trainee programme", "International career", "Remote work", "Research assistant post", "Academic post", "Apprenticeship", "Volunteer-to-career pathway", "Career fair"] },
  { key: "entrepreneurship", label: "Entrepreneurship, Innovation & Startups", short: "Entrepreneurship", launch: false,
    subtypes: ["Startup competition", "Business incubation", "Accelerator", "Innovation challenge", "Entrepreneurial grant", "Founder mentorship", "Business development workshop", "Social enterprise opportunity", "Innovation showcase"] },
  { key: "mobility", label: "International Mobility & Exchange", short: "Mobility", launch: false,
    subtypes: ["Academic exchange", "Visiting scholar programme", "Student mobility", "Summer or winter school", "Cultural exchange", "Research exchange", "Study tour", "Institutional partnership"] },
  { key: "mentorship", label: "Mentorship, Fellowship & Leadership", short: "Mentorship", launch: false,
    subtypes: ["Academic mentorship", "Research mentorship", "Professional mentorship", "Leadership fellowship", "Young researcher programme", "Women in leadership", "Emerging scholars programme", "Mentorship circle"] },
  { key: "awards", label: "Awards, Recognition & Competitions", short: "Awards", launch: false,
    subtypes: ["International research award", "Academic excellence award", "Writing or essay competition", "Innovation award", "Young achiever recognition", "Professional excellence award", "Research presentation competition", "Community impact recognition"] },
  { key: "open-knowledge", label: "Open Knowledge, Publications & Digital Libraries", short: "Open knowledge", launch: false,
    subtypes: ["Open-access journal", "Free academic publication", "Public research repository", "Digital library", "Open database", "Research toolkit", "Policy or white paper", "Open-source educational resource", "Public-domain collection"] },
  { key: "social-impact", label: "Humanitarian, Community & Social Impact", short: "Social impact", launch: false,
    subtypes: ["Community development", "Educational outreach", "Youth empowerment", "Environmental initiative", "Public health education", "Community volunteering", "Disaster resilience education", "Non-profit capacity building", "Social innovation project"] },
  { key: "digital", label: "Digital Inclusion, Technology & AI Literacy", short: "Digital & AI", launch: false,
    subtypes: ["Digital literacy programme", "AI literacy", "Technology training", "Coding and computing", "Open-source software", "Digital skills workshop", "Cybersecurity awareness", "Digital accessibility resource"] },
  { key: "networks", label: "Global Networks, Associations & Memberships", short: "Networks", launch: false,
    subtypes: ["Professional association", "Academic society", "Research network", "International community", "Institutional membership", "Professional chapter", "Expert directory", "Working group", "Networking opportunity"] },
  { key: "inclusion", label: "Inclusion, Accessibility & Equal Opportunity", short: "Inclusion", launch: false,
    subtypes: ["For persons with disabilities", "Low-income learner support", "Rural or underserved communities", "Accessible learning material", "Multilingual resource", "Digital accessibility initiative", "First-generation student support", "Inclusive leadership", "Community-based learning"] },
];

export const AREA_KEYS: readonly string[] = DIRECTORY_AREAS.map((a) => a.key);
export const LAUNCH_AREA_KEYS: readonly string[] = DIRECTORY_AREAS.filter((a) => a.launch).map((a) => a.key);

export function areaByKey(key: string | null | undefined): DirectoryArea | undefined {
  return DIRECTORY_AREAS.find((a) => a.key === key);
}

// ── Facets ──────────────────────────────────────────────────────────────────
// The ten opportunity types are three independent facets: a listing can be
// fully funded, competitive and in person at the same time.

export const FUNDING = ["FULLY_FUNDED", "PARTIALLY_FUNDED", "FREE_ACCESS", "PAID", "NOT_STATED"] as const;
export const SELECTION = ["COMPETITIVE", "OPEN_ENROLMENT", "INVITATION"] as const;
export const FORMAT = ["VIRTUAL", "IN_PERSON", "HYBRID"] as const;
export const COVERAGE = ["TUITION", "LIVING", "TRAVEL", "INSURANCE", "STIPEND", "SALARY", "RESEARCH_COSTS"] as const;
export const LEVELS = ["ANY", "SECONDARY", "UNDERGRADUATE", "MASTERS", "DOCTORAL", "POSTDOCTORAL", "EARLY_CAREER", "PROFESSIONAL", "EDUCATOR", "ORGANISATION"] as const;
export const VERIFICATION = ["VERIFIED", "SOURCE_LISTED", "COMMUNITY"] as const;
export const PUBLISH_STATES = ["DRAFT", "PUBLISHED", "SUSPENDED", "REJECTED", "ARCHIVED"] as const;

export type Funding = (typeof FUNDING)[number];
export type Selection = (typeof SELECTION)[number];
export type Format = (typeof FORMAT)[number];
export type Verification = (typeof VERIFICATION)[number];
export type PublishState = (typeof PUBLISH_STATES)[number];

export const FUNDING_LABEL: Record<Funding, string> = {
  FULLY_FUNDED: "Fully funded", PARTIALLY_FUNDED: "Partially funded", FREE_ACCESS: "Free access", PAID: "Paid (salary or stipend)", NOT_STATED: "Funding not stated",
};
export const SELECTION_LABEL: Record<Selection, string> = { COMPETITIVE: "Competitive", OPEN_ENROLMENT: "Open enrolment", INVITATION: "Invitation-based" };
export const FORMAT_LABEL: Record<Format, string> = { VIRTUAL: "Virtual", IN_PERSON: "In person", HYBRID: "Hybrid" };
export const VERIFICATION_LABEL: Record<Verification, string> = { VERIFIED: "Officially verified", SOURCE_LISTED: "Source-listed", COMMUNITY: "Community-submitted" };
export const LEVEL_LABEL: Record<(typeof LEVELS)[number], string> = {
  ANY: "Anyone", SECONDARY: "Secondary school", UNDERGRADUATE: "Undergraduate", MASTERS: "Master's", DOCTORAL: "Doctoral", POSTDOCTORAL: "Postdoctoral",
  EARLY_CAREER: "Early-career", PROFESSIONAL: "Professional", EDUCATOR: "Educator", ORGANISATION: "Organisation",
};
export const COVERAGE_LABEL: Record<(typeof COVERAGE)[number], string> = {
  TUITION: "Tuition", LIVING: "Living costs", TRAVEL: "Travel", INSURANCE: "Insurance", STIPEND: "Stipend", SALARY: "Salary", RESEARCH_COSTS: "Research costs",
};

/** Shown wherever listings appear. `publisher` is the site's own name (a white-label site shows its name). */
export function directoryDisclaimer(publisher: string): string {
  return `Listing an opportunity does not mean ${publisher} endorses, accredits or guarantees it. Always apply through the organiser's official link. ${publisher} never charges a fee to apply through this directory.`;
}

// ── Status ──────────────────────────────────────────────────────────────────

export type OpportunityStatus = "OPEN" | "UPCOMING" | "CLOSED" | "SUSPENDED";

export interface StatusInput {
  publishState: string;
  opensAt: Date | null;
  closesAt: Date | null;
  rolling: boolean;
  endsAt: Date | null;
}

/** Calculated, never stored, so an expired listing can never read as open. */
export function opportunityStatus(o: StatusInput, now: Date = new Date()): OpportunityStatus {
  if (o.publishState === "SUSPENDED") return "SUSPENDED";
  if (o.opensAt && o.opensAt.getTime() > now.getTime()) return "UPCOMING";
  if (!o.rolling && o.closesAt && o.closesAt.getTime() < now.getTime()) return "CLOSED";
  if (!o.closesAt && o.endsAt && o.endsAt.getTime() < now.getTime()) return "CLOSED";
  return "OPEN";
}

export const STATUS_LABEL: Record<OpportunityStatus, string> = { OPEN: "Open", UPCOMING: "Upcoming", CLOSED: "Closed", SUSPENDED: "Suspended" };

/**
 * Calendar days until the deadline in the organiser's zone: 0 = closes
 * today, 1 = tomorrow. Null when there is no deadline or it has passed.
 */
export function daysLeft(closesAt: Date | null, now: Date = new Date(), tz: string | null = null): number | null {
  if (!closesAt || closesAt.getTime() < now.getTime()) return null;
  const day = (d: Date) => Date.parse(`${utcToZoned(d, tz)}T00:00:00Z`);
  return Math.round((day(closesAt) - day(now)) / 86_400_000);
}

// ── Slugs and duplicates ────────────────────────────────────────────────────

export function slugify(s: string): string {
  return s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/g, "");
}

function norm(s: string): string {
  return s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\b(the|a|an|of|for|and|in|on|to|programme|program)\b/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

/**
 * Same call posted by different sites → same fingerprint: normalised title,
 * normalised organiser and the deadline's date (or "rolling"/"none").
 */
export function opportunityFingerprint(title: string, organiser: string, closesAt: Date | null, rolling = false): string {
  const when = rolling ? "rolling" : closesAt ? closesAt.toISOString().slice(0, 10) : "none";
  return `${norm(title)}|${norm(organiser)}|${when}`;
}

// ── Validation ──────────────────────────────────────────────────────────────

const httpsUrl = z
  .string()
  .trim()
  .url()
  .max(2000)
  .refine((u) => /^https?:\/\//i.test(u), "Must be a web address starting with http:// or https://");

const optUrl = z.union([httpsUrl, z.literal(""), z.null()]).optional().transform((v) => (v ? v : null));
const optText = (max: number) => z.union([z.string().trim().max(max), z.null()]).optional().transform((v) => (v ? v : null));
const optDate = z
  .union([z.string().trim(), z.null()])
  .optional()
  .transform((v, ctx) => {
    if (!v) return null;
    const d = new Date(v);
    if (Number.isNaN(d.getTime())) {
      ctx.addIssue({ code: "custom", message: "Not a valid date" });
      return z.NEVER;
    }
    return d;
  });

const countryCode = z.string().trim().toUpperCase().refine((c) => c === "WORLDWIDE" || /^[A-Z]{2}$/.test(c), "Use two-letter country codes or WORLDWIDE");

const isZone = (tz: string) => {
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
};

/** Everything a checker can set on a listing (admin create/update). */
export const opportunityInputSchema = z
  .object({
    title: z.string().trim().min(3).max(200),
    summary: z.string().trim().min(20).max(600),
    howToApply: optText(1500),
    area: z.enum(AREA_KEYS as [string, ...string[]]),
    areas: z.array(z.enum(AREA_KEYS as [string, ...string[]])).max(4).optional().default([]),
    subtype: optText(120),
    funding: z.enum(FUNDING).default("NOT_STATED"),
    selection: z.enum(SELECTION).default("COMPETITIVE"),
    format: z.enum(FORMAT).default("IN_PERSON"),
    coverage: z.array(z.enum(COVERAGE)).max(COVERAGE.length).optional().default([]),
    fundingNote: optText(300),
    hasFee: z.union([z.boolean(), z.null()]).optional().default(null),
    feeNote: optText(300),
    organiserName: z.string().trim().min(2).max(200),
    organiserUrl: optUrl,
    organiserRorId: z
      .union([z.string().trim().regex(/^0[a-z0-9]{8}$/, "A ROR ID looks like 01an7q238"), z.literal(""), z.null()])
      .optional()
      .transform((v) => (v ? v : null)),
    officialUrl: httpsUrl,
    sourceUrl: optUrl,
    eligibleCountries: z.array(countryCode).max(250).optional().default([]),
    eligibilityNote: optText(800),
    levels: z.array(z.enum(LEVELS)).max(LEVELS.length).optional().default([]),
    fields: z.array(z.string().trim().max(60)).max(20).optional().default([]),
    languages: z.array(z.string().trim().toLowerCase().regex(/^[a-z]{2}$/)).max(20).optional().default([]),
    location: optText(200),
    opensAt: optDate,
    closesAt: optDate,
    rolling: z.boolean().optional().default(false),
    timezone: z
      .union([z.string().trim().refine(isZone, "Unknown time zone"), z.literal(""), z.null()])
      .optional()
      .transform((v) => (v ? v : null)),
    startsAt: optDate,
    endsAt: optDate,
    evidenceUrl: optUrl,
    checkNote: optText(1000),
  })
  .superRefine((o, ctx) => {
    if (o.opensAt && o.closesAt && o.opensAt > o.closesAt) ctx.addIssue({ code: "custom", path: ["closesAt"], message: "Closing date is before the opening date" });
    if (o.startsAt && o.endsAt && o.startsAt > o.endsAt) ctx.addIssue({ code: "custom", path: ["endsAt"], message: "End date is before the start date" });
    if (o.areas.includes(o.area)) ctx.addIssue({ code: "custom", path: ["areas"], message: "The main area is already set" });
    if (o.hasFee === true && !o.feeNote) ctx.addIssue({ code: "custom", path: ["feeNote"], message: "Say what the fee is" });
  });

export type OpportunityInput = z.infer<typeof opportunityInputSchema>;

/** What the public may send (always lands as a Community-submitted draft). */
export const submissionSchema = z.object({
  title: z.string().trim().min(3).max(200),
  organiserName: z.string().trim().min(2).max(200),
  officialUrl: httpsUrl,
  area: z.enum(AREA_KEYS as [string, ...string[]]),
  closesAt: optDate,
  summary: z.string().trim().min(20).max(600),
  submitterEmail: z.union([z.string().trim().email().max(200), z.literal(""), z.null()]).optional().transform((v) => (v ? v : null)),
  /** Honeypot: real people never see or fill it. */
  website: z.string().max(0).optional(),
});

// ── Completeness and verification ───────────────────────────────────────────

export interface CompletenessInput {
  title: string;
  summary: string;
  howToApply: string | null;
  organiserName: string;
  officialUrl: string;
  eligibleCountries: string[];
  eligibilityNote: string | null;
  levels: string[];
  closesAt: Date | null;
  rolling: boolean;
  startsAt: Date | null;
  funding: string;
  fundingNote: string | null;
  coverage: string[];
  hasFee: boolean | null;
}

/** The governance checklist: facts a listing must show (or mark "not stated"). */
export function missingFields(o: CompletenessInput): string[] {
  const out: string[] = [];
  if (!o.officialUrl) out.push("Official link");
  if (!o.organiserName) out.push("Organiser");
  if (o.eligibleCountries.length === 0 && !o.eligibilityNote) out.push("Who can apply (countries)");
  if (o.levels.length === 0 && !o.eligibilityNote) out.push("Eligibility requirements");
  if (!o.closesAt && !o.rolling && !o.startsAt) out.push("Closing date, rolling deadline or event date");
  if (o.funding !== "NOT_STATED" && o.funding !== "FREE_ACCESS" && !o.fundingNote && o.coverage.length === 0) out.push("Funding amount or coverage");
  if (!o.howToApply) out.push("How to apply");
  if (o.hasFee === null) out.push("Participation fee (yes or no)");
  return out;
}

export function completeness(o: CompletenessInput): number {
  const total = 8;
  return Math.round(((total - missingFields(o).length) / total) * 100);
}

/** Reasons a listing cannot be marked "Officially verified" yet. Empty = allowed. */
export function verifyIssues(o: CompletenessInput & { evidenceUrl: string | null }): string[] {
  const issues = missingFields(o).map((f) => `Missing: ${f}`);
  if (!o.evidenceUrl) issues.push("Missing: evidence link (the organiser page you checked)");
  return issues;
}

/** Days before a verified listing must be checked again. */
export const RECHECK_DAYS = 30;

export function needsRecheck(lastVerifiedAt: Date | null, now: Date = new Date()): boolean {
  if (!lastVerifiedAt) return true;
  return now.getTime() - lastVerifiedAt.getTime() > RECHECK_DAYS * 86_400_000;
}

// ── Public search query ─────────────────────────────────────────────────────

export interface DirectoryQuery {
  q: string;
  area: string | null;
  funding: Funding[];
  selection: Selection[];
  format: Format[];
  country: string | null;
  level: string | null;
  field: string | null;
  language: string | null;
  /** "none": only listings that say there is no fee to apply. */
  fee: "none" | null;
  status: "open" | "upcoming" | "closed" | "all";
  sort: DirectorySort;
  page: number;
}

export const SORTS = ["deadline", "newest", "checked", "title", "organiser"] as const;
export type DirectorySort = (typeof SORTS)[number];
export const SORT_LABEL: Record<DirectorySort, string> = {
  deadline: "Closing soonest",
  newest: "Newest first",
  checked: "Recently checked",
  title: "Title, A to Z",
  organiser: "Organiser, A to Z",
};

export const PAGE_SIZE = 20;

function many<T extends string>(v: string | string[] | undefined, allowed: readonly T[]): T[] {
  const list = (Array.isArray(v) ? v : v ? v.split(",") : []).map((s) => s.trim().toUpperCase());
  return [...new Set(list.filter((s): s is T => (allowed as readonly string[]).includes(s)))];
}

/** Parses URL search params into a safe query. Unknown values are dropped. */
export function parseDirectoryQuery(sp: Record<string, string | string[] | undefined>): DirectoryQuery {
  const one = (k: string) => {
    const v = sp[k];
    return (Array.isArray(v) ? v[0] : v)?.trim() ?? "";
  };
  const area = one("area");
  const country = one("country").toUpperCase();
  const level = one("level").toUpperCase();
  const status = one("status");
  const field = one("field").toLowerCase().slice(0, 60);
  const language = one("language").toLowerCase();
  const sort = one("sort");
  const page = Number.parseInt(one("page") || "1", 10);
  return {
    q: one("q").slice(0, 120),
    area: AREA_KEYS.includes(area) ? area : null,
    funding: many(sp.funding, FUNDING),
    selection: many(sp.selection, SELECTION),
    format: many(sp.format, FORMAT),
    country: /^[A-Z]{2}$/.test(country) ? country : null,
    level: (LEVELS as readonly string[]).includes(level) ? level : null,
    field: /^[a-z][a-z \-]{1,59}$/.test(field) && field !== "any" ? field : null,
    language: /^[a-z]{2}$/.test(language) ? language : null,
    fee: one("fee") === "none" ? "none" : null,
    status: status === "upcoming" || status === "closed" || status === "all" ? status : "open",
    sort: (SORTS as readonly string[]).includes(sort) ? (sort as DirectorySort) : "deadline",
    page: Number.isFinite(page) && page > 0 && page < 1000 ? page : 1,
  };
}

/** Back to a URL query string (only non-default values), for links and paging. */
export function directoryQueryString(q: Partial<DirectoryQuery>): string {
  const p = new URLSearchParams();
  if (q.q) p.set("q", q.q);
  if (q.area) p.set("area", q.area);
  if (q.funding?.length) p.set("funding", q.funding.join(","));
  if (q.selection?.length) p.set("selection", q.selection.join(","));
  if (q.format?.length) p.set("format", q.format.join(","));
  if (q.country) p.set("country", q.country);
  if (q.level) p.set("level", q.level);
  if (q.field) p.set("field", q.field);
  if (q.language) p.set("language", q.language);
  if (q.fee) p.set("fee", q.fee);
  if (q.status && q.status !== "open") p.set("status", q.status);
  if (q.sort && q.sort !== "deadline") p.set("sort", q.sort);
  if (q.page && q.page > 1) p.set("page", String(q.page));
  const s = p.toString();
  return s ? `?${s}` : "";
}

// ── Structured data ─────────────────────────────────────────────────────────

export interface JsonLdInput {
  slug: string;
  title: string;
  summary: string;
  area: string;
  organiserName: string;
  organiserUrl: string | null;
  officialUrl: string;
  format: string;
  location: string | null;
  opensAt: Date | null;
  closesAt: Date | null;
  startsAt: Date | null;
  endsAt: Date | null;
  funding: string;
  fundingNote: string | null;
  hasFee: boolean | null;
  updatedAt: Date;
}

/**
 * schema.org for a listing page. Events become Event (Google shows these);
 * everything else is a plain CreativeWork-style WebPage about the
 * opportunity, with the organiser and deadline, so nothing claims a rich
 * result type the data doesn't support.
 */
export function opportunityJsonLd(o: JsonLdInput, pageUrl: string): Record<string, unknown> {
  const organizer = { "@type": "Organization", name: o.organiserName, ...(o.organiserUrl ? { url: o.organiserUrl } : {}) };
  if (o.area === "events" && o.startsAt) {
    const attendance =
      o.format === "VIRTUAL" ? "https://schema.org/OnlineEventAttendanceMode"
      : o.format === "HYBRID" ? "https://schema.org/MixedEventAttendanceMode"
      : "https://schema.org/OfflineEventAttendanceMode";
    const online = { "@type": "VirtualLocation", url: o.officialUrl };
    const place = o.location ? { "@type": "Place", name: o.location, address: o.location } : undefined;
    return {
      "@context": "https://schema.org",
      "@type": "Event",
      name: o.title,
      description: o.summary,
      url: pageUrl,
      startDate: o.startsAt.toISOString(),
      ...(o.endsAt ? { endDate: o.endsAt.toISOString() } : {}),
      eventAttendanceMode: attendance,
      eventStatus: "https://schema.org/EventScheduled",
      location: o.format === "VIRTUAL" ? online : o.format === "HYBRID" ? [online, ...(place ? [place] : [])] : place ?? online,
      organizer,
      ...(o.hasFee === false ? { isAccessibleForFree: true } : {}),
    };
  }
  return {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: o.title,
    description: o.summary,
    url: pageUrl,
    dateModified: o.updatedAt.toISOString(),
    about: {
      "@type": o.area === "free-learning" ? "LearningResource" : o.area === "scholarships" || o.area === "research" ? "MonetaryGrant" : "Thing",
      name: o.title,
      url: o.officialUrl,
      ...(o.area === "scholarships" || o.area === "research" ? { funder: organizer } : { provider: organizer }),
      ...(o.closesAt ? { expires: o.closesAt.toISOString() } : {}),
      ...(o.hasFee === false ? { isAccessibleForFree: true } : {}),
    },
  };
}

// ── Calendar file and feed ──────────────────────────────────────────────────

function icsEscape(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** Folds a content line at 75 octets, as the iCalendar standard (RFC 5545) requires. */
function icsFold(line: string): string {
  const bytes = new TextEncoder().encode(line);
  if (bytes.length <= 75) return line;
  const out: string[] = [];
  let cur = "";
  let curLen = 0;
  for (const ch of line) {
    const n = new TextEncoder().encode(ch).length;
    if (curLen + n > (out.length ? 74 : 75)) {
      out.push(cur);
      cur = "";
      curLen = 0;
    }
    cur += ch;
    curLen += n;
  }
  out.push(cur);
  return out.join("\r\n ");
}

const icsDate = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const icsDay = (d: Date) => d.toISOString().slice(0, 10).replace(/-/g, "");

export interface IcsInput {
  id: string;
  title: string;
  organiserName: string;
  officialUrl: string;
  closesAt: Date | null;
  startsAt: Date | null;
  endsAt: Date | null;
  location: string | null;
  updatedAt: Date;
}

/**
 * A one-event calendar file: the event itself when it has a start date,
 * otherwise an all-day "deadline" entry with a reminder two days before.
 * Null when there is no date to put in a calendar.
 */
/** One calendar event (VEVENT lines) for a listing, or null when it has no date. */
export function opportunityEvent(o: IcsInput, pageUrl: string, now: Date = new Date()): string[] | null {
  const lines = ["BEGIN:VEVENT"];
  lines.push(`UID:${o.id}@knowledge-directory`, `DTSTAMP:${icsDate(now)}`, `LAST-MODIFIED:${icsDate(o.updatedAt)}`);
  const desc = `${o.organiserName}. Apply only through the official link: ${o.officialUrl}\nDirectory page: ${pageUrl}`;
  if (o.startsAt) {
    lines.push(`DTSTART:${icsDate(o.startsAt)}`, `DTEND:${icsDate(o.endsAt ?? new Date(o.startsAt.getTime() + 3_600_000))}`, `SUMMARY:${icsEscape(o.title)}`);
    if (o.location) lines.push(`LOCATION:${icsEscape(o.location)}`);
  } else if (o.closesAt) {
    const next = new Date(o.closesAt.getTime() + 86_400_000);
    lines.push(`DTSTART;VALUE=DATE:${icsDay(o.closesAt)}`, `DTEND;VALUE=DATE:${icsDay(next)}`, `SUMMARY:${icsEscape(`Deadline: ${o.title}`)}`);
    lines.push("BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${icsEscape(`Deadline in 2 days: ${o.title}`)}`, "TRIGGER:-P2D", "END:VALARM");
  } else {
    return null;
  }
  lines.push(`DESCRIPTION:${icsEscape(desc)}`, `URL:${o.officialUrl}`, "END:VEVENT");
  return lines;
}

/** A calendar holding the given events, folded and CRLF-terminated. */
export function icsCalendar(events: string[][], name?: string): string {
  const head = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Open Knowledge Directory//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH"];
  if (name) head.push(`X-WR-CALNAME:${icsEscape(name)}`, "REFRESH-INTERVAL;VALUE=DURATION:PT12H", "X-PUBLISHED-TTL:PT12H");
  return [...head, ...events.flat(), "END:VCALENDAR"].map(icsFold).join("\r\n") + "\r\n";
}

export function opportunityIcs(o: IcsInput, pageUrl: string, now: Date = new Date()): string | null {
  const ev = opportunityEvent(o, pageUrl, now);
  return ev ? icsCalendar([ev]) : null;
}

function xmlEscape(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}

export interface FeedItem {
  slug: string;
  title: string;
  summary: string;
  organiserName: string;
  area: string;
  closesAt: Date | null;
  createdAt: Date;
}

/** RSS 2.0 of the newest listings, so people and other sites can follow the directory. */
export function directoryRss(items: FeedItem[], baseUrl: string, siteName: string): string {
  const entries = items
    .map((i) => {
      const url = `${baseUrl}/directory/${i.slug}`;
      const area = areaByKey(i.area)?.short ?? i.area;
      const deadline = i.closesAt ? ` Deadline: ${i.closesAt.toISOString().slice(0, 10)}.` : "";
      return [
        "<item>",
        `<title>${xmlEscape(i.title)}</title>`,
        `<link>${xmlEscape(url)}</link>`,
        `<guid isPermaLink="true">${xmlEscape(url)}</guid>`,
        `<category>${xmlEscape(area)}</category>`,
        `<description>${xmlEscape(`${i.organiserName}. ${i.summary}${deadline}`)}</description>`,
        `<pubDate>${i.createdAt.toUTCString()}</pubDate>`,
        "</item>",
      ].join("");
    })
    .join("\n");
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    "<channel>",
    `<title>${xmlEscape(`${siteName} Open International Knowledge Directory`)}</title>`,
    `<link>${xmlEscape(`${baseUrl}/directory`)}</link>`,
    `<atom:link href="${xmlEscape(`${baseUrl}/directory/feed.xml`)}" rel="self" type="application/rss+xml"/>`,
    "<description>New scholarships, free learning, research funding and events. Listing does not mean endorsement.</description>",
    "<language>en</language>",
    entries,
    "</channel>",
    "</rss>",
  ].join("\n");
}

// ── Time zones ──────────────────────────────────────────────────────────────

function offsetMinutes(at: Date, tz: string): number {
  const name = new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "longOffset" })
    .formatToParts(at)
    .find((p) => p.type === "timeZoneName")?.value ?? "GMT";
  const m = /GMT([+-])(\d{2}):?(\d{2})?/.exec(name);
  if (!m) return 0;
  const mins = Number(m[2]) * 60 + Number(m[3] ?? 0);
  return m[1] === "-" ? -mins : mins;
}

/**
 * "2027-01-15T23:59" as wall-clock time in `tz` → the real moment (UTC).
 * Without a zone the time is read as UTC. Used so a deadline typed as the
 * organiser's local date is stored correctly wherever the checker is.
 */
export function zonedToUtc(local: string, tz: string | null): Date {
  const [datePart, timePart = "00:00"] = local.split("T");
  const asUtc = new Date(`${datePart}T${timePart.length === 5 ? `${timePart}:00` : timePart}Z`);
  if (!tz || Number.isNaN(asUtc.getTime())) return asUtc;
  const first = new Date(asUtc.getTime() - offsetMinutes(asUtc, tz) * 60_000);
  // Second pass settles the offset when the first guess crossed a clock change.
  return new Date(asUtc.getTime() - offsetMinutes(first, tz) * 60_000);
}

/** A deadline date → the last second of that day in the organiser's zone. */
export function deadlineToUtc(date: string, tz: string | null): Date {
  return zonedToUtc(`${date}T23:59:59`, tz);
}

/** The moment back as "YYYY-MM-DD" (or "YYYY-MM-DDTHH:mm") in `tz`, for form fields. */
export function utcToZoned(iso: string | Date, tz: string | null, withTime = false): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", { timeZone: tz || "UTC", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(d)
      .map((p) => [p.type, p.value]),
  );
  const date = `${parts.year}-${parts.month}-${parts.day}`;
  return withTime ? `${date}T${parts.hour}:${parts.minute}` : date;
}

/** Every current country and territory (ISO 3166-1), for the "I live in" filter. */
export const COUNTRY_CODES: readonly string[] = [
  "AD", "AE", "AF", "AG", "AI", "AL", "AM", "AO", "AR", "AS", "AT", "AU", "AW", "AX", "AZ", "BA", "BB", "BD", "BE", "BF",
  "BG", "BH", "BI", "BJ", "BL", "BM", "BN", "BO", "BQ", "BR", "BS", "BT", "BW", "BY", "BZ", "CA", "CC", "CD", "CF", "CG",
  "CH", "CI", "CK", "CL", "CM", "CN", "CO", "CR", "CU", "CV", "CW", "CX", "CY", "CZ", "DE", "DJ", "DK", "DM", "DO", "DZ",
  "EC", "EE", "EG", "EH", "ER", "ES", "ET", "FI", "FJ", "FK", "FM", "FO", "FR", "GA", "GB", "GD", "GE", "GF", "GG", "GH",
  "GI", "GL", "GM", "GN", "GP", "GQ", "GR", "GS", "GT", "GU", "GW", "GY", "HK", "HN", "HR", "HT", "HU", "ID", "IE", "IL",
  "IM", "IN", "IO", "IQ", "IR", "IS", "IT", "JE", "JM", "JO", "JP", "KE", "KG", "KH", "KI", "KM", "KN", "KP", "KR", "KW",
  "KY", "KZ", "LA", "LB", "LC", "LI", "LK", "LR", "LS", "LT", "LU", "LV", "LY", "MA", "MC", "MD", "ME", "MF", "MG", "MH",
  "MK", "ML", "MM", "MN", "MO", "MP", "MQ", "MR", "MS", "MT", "MU", "MV", "MW", "MX", "MY", "MZ", "NA", "NC", "NE", "NF",
  "NG", "NI", "NL", "NO", "NP", "NR", "NU", "NZ", "OM", "PA", "PE", "PF", "PG", "PH", "PK", "PL", "PM", "PN", "PR", "PS",
  "PT", "PW", "PY", "QA", "RE", "RO", "RS", "RU", "RW", "SA", "SB", "SC", "SD", "SE", "SG", "SH", "SI", "SJ", "SK", "SL",
  "SM", "SN", "SO", "SR", "SS", "ST", "SV", "SX", "SY", "SZ", "TC", "TD", "TF", "TG", "TH", "TJ", "TK", "TL", "TM", "TN",
  "TO", "TR", "TT", "TV", "TW", "TZ", "UA", "UG", "US", "UY", "UZ", "VA", "VC", "VE", "VG", "VI", "VN", "VU", "WF", "WS",
  "XK", "YE", "YT", "ZA", "ZM", "ZW",
];
