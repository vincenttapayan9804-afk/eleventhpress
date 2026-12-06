/**
 * Pure mappers from open registries to directory records (checked 2026-12-05).
 *
 * Every registry here publishes an official API for reuse:
 *  - ROR: metadata CC0; locations come from GeoNames under CC BY 4.0.
 *  - re3data: metadata CC0.
 *  - DOAJ: journal metadata CC BY-SA 4.0, so it is credited and shared alike.
 *  - OpenAlex: data CC0.
 *  - Wikidata: structured data CC0 (read through the official query service).
 *  - OpenAIRE Graph: CC BY 4.0, so it is credited with a link to the licence,
 *    and no endorsement by OpenAIRE is implied.
 *
 * Imported records are always "Source-listed". Summaries are written from
 * the registry's facts in a fixed pattern, except re3data's descriptions,
 * which are CC0 and quoted with credit. Premium fields are only filled with
 * what the registry itself states.
 */
import { iso2FromIso3 } from "./iso3";

export type RegistrySource = "ROR" | "RE3DATA" | "DOAJ" | "OPENALEX" | "WIKIDATA" | "OPENAIRE";

export interface RecordDetails {
  /** Premium fields, keyed by the collection's own premium labels. */
  premium: Record<string, string>;
  /** Other facts from the registry (established, acronym, identifiers). */
  facts: Record<string, string>;
  /** Coordinates of the organisation's city, as the registry states them (ROR, from GeoNames). */
  geo?: { lat: number; lng: number; region?: string };
  /** Relationships the registry documents (ROR: parent, child, related, successor, predecessor). */
  links?: { type: string; id: string; name: string }[];
}

export interface ImportedRecord {
  collection: string;
  name: string;
  category: string;
  country: string;
  city: string | null;
  url: string;
  summary: string;
  source: RegistrySource;
  sourceId: string;
  sourceUrl: string;
  licence: string;
  details: RecordDetails;
}

export { SOURCE_LABEL } from "../source-labels";

export const SOURCE_LICENCE: Record<RegistrySource, string> = {
  ROR: "ROR metadata: CC0. Location data: GeoNames, CC BY 4.0.",
  RE3DATA: "re3data metadata: CC0.",
  DOAJ: "DOAJ journal metadata: CC BY-SA 4.0. Shared under the same licence.",
  OPENALEX: "OpenAlex data: CC0.",
  WIKIDATA: "Wikidata structured data: CC0.",
  OPENAIRE: "OpenAIRE Graph data: CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Not endorsed by OpenAIRE.",
};

const NAMED: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", hellip: "…" };

/** Turns HTML character codes some registries leave in their text (&#039;, &amp;) into the characters themselves. */
export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const n = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m;
    }
    return NAMED[e.toLowerCase()] ?? m;
  });
}

const clean = (s: unknown): string => (typeof s === "string" ? decodeEntities(s).replace(/\s+/g, " ").trim() : "");

/** re3data flags closed or moved repositories with a "<<<!!!<<<" notice at the start of the description. */
export function isRetiredRepository(description: string): boolean {
  return /[<>]{3}!!![<>]{3}|\bis (now )?closed\b|no longer (available|accessible|maintained|online)|has been (discontinued|retired|shut down)/i.test(description);
}

/** A usable website address: http(s) only, no spaces, at most 500 characters. */
export function websiteOf(u: unknown): string | null {
  const s = clean(u);
  if (!s || s.length > 500) return null;
  try {
    const url = new URL(s);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

/** Host without "www.", for spotting the same organisation in two sources. */
export function hostKey(u: string): string {
  try {
    return new URL(u).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "";
  }
}

function countryName(code: string): string {
  if (code === "INTL") return "";
  if (code === "EU") return "the European Union";
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}

/** A country name as it reads in a sentence: "the United Kingdom", "Germany". */
function countryInSentence(code: string): string {
  const n = countryName(code);
  return /^(United |Netherlands|Philippines|Bahamas|Gambia|Maldives|Seychelles|Comoros|Marshall |Solomon |Cayman |Falkland |Faroe |Dominican Republic|Central African|Czech Republic|Congo - |Vatican)/.test(n) ? `the ${n}` : n;
}

function place(city: string | null, country: string): string {
  const c = countryName(country);
  return [city, c].filter(Boolean).join(", ");
}

/** Cut text at a sentence end near `max` characters. */
export function trimText(s: string, max = 320): string {
  const t = clean(s);
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "));
  return end > max * 0.5 ? cut.slice(0, end + 1) : `${cut.slice(0, cut.lastIndexOf(" ")).replace(/[,;:]$/, "")}…`;
}

// ── ROR ─────────────────────────────────────────────────────────────────────

/** ROR organisation types we import, and where each one goes. */
export const ROR_JOBS = [
  { key: "education", collection: "organizations", category: "Universities", noun: "A university or education organisation" },
  { key: "government", collection: "organizations", category: "Government agencies", noun: "A government organisation" },
  { key: "nonprofit", collection: "organizations", category: "NGOs", noun: "A non-profit organisation" },
  { key: "funder", collection: "ngos-foundations", category: "Foundations", noun: "A research funder" },
  { key: "facility", collection: "research-centers", category: "Scientific facilities", noun: "A research facility" },
] as const;
export type RorJob = (typeof ROR_JOBS)[number];

interface RorName { value?: string; types?: string[]; lang?: string | null }
interface RorOrg {
  id?: string;
  status?: string;
  types?: string[];
  established?: number | null;
  names?: RorName[];
  links?: { type?: string; value?: string }[];
  locations?: { geonames_details?: { country_code?: string; name?: string; lat?: number; lng?: number; country_subdivision_name?: string } }[];
  relationships?: { type?: string; id?: string; label?: string }[];
  external_ids?: { type?: string; preferred?: string | null; all?: string[] }[];
}

export function mapRor(o: RorOrg, job: RorJob): ImportedRecord | null {
  if (o.status !== "active" || !o.id) return null;
  // Funders that are government bodies are agencies, not foundations.
  if (job.key === "funder" && o.types?.includes("government")) return null;
  const name = clean(o.names?.find((n) => n.types?.includes("ror_display"))?.value ?? o.names?.find((n) => n.types?.includes("label"))?.value);
  const url = websiteOf(o.links?.find((l) => l.type === "website")?.value);
  if (!name || !url) return null;
  const geo = o.locations?.[0]?.geonames_details;
  const country = /^[A-Z]{2}$/.test(geo?.country_code ?? "") ? geo!.country_code! : "INTL";
  const city = clean(geo?.name) || null;
  const acronym = clean(o.names?.find((n) => n.types?.includes("acronym"))?.value);
  const where = place(city, country);
  const facts: Record<string, string> = { "ROR ID": o.id };
  if (o.established) facts.Established = String(o.established);
  if (acronym) facts.Acronym = acronym;
  const premium: Record<string, string> = {};
  if (where) premium.Locations = where;
  const geoOk = typeof geo?.lat === "number" && typeof geo?.lng === "number" && Math.abs(geo.lat) <= 90 && Math.abs(geo.lng) <= 180;
  const links = (o.relationships ?? [])
    .filter((r) => r.type && r.id && r.label)
    .slice(0, 25)
    .map((r) => ({ type: r.type!.toLowerCase(), id: r.id!.replace("https://ror.org/", ""), name: clean(r.label) }));
  return {
    collection: job.collection,
    name,
    category: job.category,
    country,
    city,
    url,
    summary: `${job.noun}${where ? ` based in ${where}` : ""}${o.established ? `, established in ${o.established}` : ""}.`,
    source: "ROR",
    sourceId: o.id.replace("https://ror.org/", ""),
    sourceUrl: o.id,
    licence: SOURCE_LICENCE.ROR,
    details: {
      premium, facts,
      ...(geoOk ? { geo: { lat: Math.round(geo!.lat! * 1e4) / 1e4, lng: Math.round(geo!.lng! * 1e4) / 1e4, ...(clean(geo!.country_subdivision_name) ? { region: clean(geo!.country_subdivision_name) } : {}) } } : {}),
      ...(links.length ? { links } : {}),
    },
  };
}

// ── re3data ─────────────────────────────────────────────────────────────────

const tag = (xml: string, name: string): string[] =>
  [...xml.matchAll(new RegExp(`<r3d:${name}(?:\\s[^>]*)?>([\\s\\S]*?)</r3d:${name}>`, "g"))].map((m) => decodeXml(m[1]).trim()).filter(Boolean);

function decodeXml(s: string): string {
  return s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
}

/** All repository ids from re3data's list endpoint. */
export function parseRe3List(xml: string): string[] {
  return [...xml.matchAll(/<id>(r3d\d+)<\/id>/g)].map((m) => m[1]);
}

const RE3_CATEGORY: Record<string, string> = { institutional: "Institutional archives", disciplinary: "Research databases", other: "Scholarly collections" };
const uniq = (a: string[]) => [...new Set(a)];

/** The re3data id of a repository whose record says it has closed or moved, so a listed copy can be hidden. */
export function retiredRe3Id(xml: string): string | null {
  const id = tag(xml, "re3data.orgIdentifier")[0];
  return id && isRetiredRepository(tag(xml, "description")[0] ?? "") ? id : null;
}

export function mapRe3(xml: string): ImportedRecord | null {
  const id = tag(xml, "re3data.orgIdentifier")[0];
  const name = clean(tag(xml, "repositoryName")[0]);
  const url = websiteOf(tag(xml, "repositoryURL")[0]);
  if (!id || !name || !url) return null;
  const types = tag(xml, "type");
  const category = RE3_CATEGORY[types[0] ?? ""] ?? "Scholarly collections";
  const countries = uniq(tag(xml, "institutionCountry").map(iso2FromIso3));
  const country = countries.length === 1 ? countries[0] : countries.find((c) => c !== "INTL") ?? "INTL";
  const description = tag(xml, "description")[0] ?? "";
  if (isRetiredRepository(description)) return null; // never list a repository that has closed
  const subjects = uniq(tag(xml, "subject").map((s) => s.replace(/^\d+\s*/, "")).filter((s) => s.length > 2)).slice(0, 8);
  const access = uniq(tag(xml, "dataAccessType"));
  const upload = uniq(tag(xml, "dataUploadType"));
  const pids = uniq(tag(xml, "pidSystem")).filter((p) => p.toLowerCase() !== "none");
  const certs = uniq(tag(xml, "certificate"));
  const size = clean(tag(xml, "size")[0]);
  const premium: Record<string, string> = {};
  if (subjects.length) premium.Disciplines = subjects.join(", ");
  if (size) premium["Indexing or repository coverage"] = size;
  if (upload.length) premium["Deposit requirements"] = `Data upload: ${upload.join(", ")}`;
  if (access.length) premium["Access policies"] = `Data access: ${access.join(", ")}`;
  if (pids.length) premium["Persistent identifiers"] = pids.join(", ");
  const facts: Record<string, string> = { "re3data ID": id };
  if (certs.length) facts.Certificates = certs.join(", ");
  const start = tag(xml, "startDate")[0];
  if (start && /^\d{4}/.test(start)) facts.Started = start.slice(0, 4);
  return {
    collection: "repositories",
    name,
    category,
    country,
    city: null,
    url,
    summary: description ? trimText(description) : `A research data repository${country !== "INTL" ? ` in ${countryName(country)}` : ""}, listed in re3data.`,
    source: "RE3DATA",
    sourceId: id,
    sourceUrl: `https://www.re3data.org/repository/${id}`,
    licence: SOURCE_LICENCE.RE3DATA,
    details: { premium, facts },
  };
}

// ── DOAJ ────────────────────────────────────────────────────────────────────

/** DOAJ is searched one Library of Congress class at a time, because its search API does not allow deep paging. */
export const DOAJ_SUBJECTS = ["A", "B", "C", "D", "E", "F", "G", "H", "J", "K", "L", "M", "N", "P", "Q", "R", "S", "T", "U", "V", "Z"] as const;

interface DoajJournal {
  id?: string;
  bibjson?: {
    title?: string;
    eissn?: string;
    pissn?: string;
    ref?: { journal?: string };
    publisher?: { name?: string; country?: string };
    subject?: { term?: string }[];
    keywords?: string[];
    apc?: { has_apc?: boolean; max?: { price?: number; currency?: string }[] };
    editorial?: { review_process?: string[] };
    license?: { type?: string }[];
    plagiarism?: { detection?: boolean };
    oa_start?: number;
    publication_time_weeks?: number;
  };
}

export function mapDoaj(j: DoajJournal): ImportedRecord | null {
  const b = j.bibjson;
  const name = clean(b?.title);
  const url = websiteOf(b?.ref?.journal);
  if (!j.id || !b || !name || !url) return null;
  const publisher = clean(b.publisher?.name);
  const country = /^[A-Z]{2}$/.test(b.publisher?.country ?? "") ? b.publisher!.country! : "INTL";
  const subjects = uniq((b.subject ?? []).map((s) => clean(s.term)).filter(Boolean)).slice(0, 4);
  const premium: Record<string, string> = {};
  const scope = subjects.length ? subjects.join(", ") : (b.keywords ?? []).slice(0, 5).join(", ");
  if (scope) premium.Scope = scope;
  if (publisher) premium.Publisher = publisher;
  if (b.editorial?.review_process?.length) premium["Peer-review policy"] = b.editorial.review_process.join(", ");
  if (typeof b.apc?.has_apc === "boolean") {
    const max = b.apc.max?.[0];
    premium.Fees = b.apc.has_apc ? `Article processing charge${max?.price ? `: up to ${max.price} ${max.currency ?? ""}`.trimEnd() : ""}` : "No article processing charge";
  }
  const policies: string[] = [];
  if (b.license?.length) policies.push(`Licence: ${b.license.map((l) => l.type).filter(Boolean).join(", ")}`);
  if (typeof b.plagiarism?.detection === "boolean") policies.push(b.plagiarism.detection ? "Plagiarism screening" : "No plagiarism screening stated");
  if (policies.length) premium["Editorial policies"] = policies.join(". ");
  premium["Indexing claims verified against authoritative registries"] = "Listed in DOAJ (read from the DOAJ registry itself)";
  const facts: Record<string, string> = {};
  if (b.eissn) facts["ISSN (online)"] = b.eissn;
  if (b.pissn) facts["ISSN (print)"] = b.pissn;
  if (b.oa_start) facts["Open access since"] = String(b.oa_start);
  if (b.publication_time_weeks) facts["Weeks to publication (stated)"] = String(b.publication_time_weeks);
  return {
    collection: "journals-publishers",
    name,
    category: "Open-access journals",
    country,
    city: null,
    url,
    summary: `An open-access journal${publisher ? ` published by ${publisher}` : ""}${country !== "INTL" ? ` (${countryName(country)})` : ""}${subjects.length ? `, covering ${subjects.slice(0, 2).join(" and ").toLowerCase()}` : ""}.`,
    source: "DOAJ",
    sourceId: j.id,
    sourceUrl: `https://doaj.org/toc/${b.eissn || b.pissn || j.id}`,
    licence: SOURCE_LICENCE.DOAJ,
    details: { premium, facts },
  };
}

// ── OpenAlex ────────────────────────────────────────────────────────────────

interface OpenAlexPublisher { id?: string; display_name?: string; homepage_url?: string | null; country_codes?: string[]; works_count?: number; hierarchy_level?: number }

export function mapOpenAlexPublisher(p: OpenAlexPublisher): ImportedRecord | null {
  const name = clean(p.display_name);
  const url = websiteOf(p.homepage_url);
  if (!p.id || !name || !url || (p.hierarchy_level ?? 0) !== 0) return null;
  const codes = (p.country_codes ?? []).filter((c) => /^[A-Z]{2}$/.test(c));
  const country = codes.length === 1 ? codes[0] : "INTL";
  const n = p.works_count ?? 0;
  const facts: Record<string, string> = { "OpenAlex ID": p.id.replace("https://openalex.org/", "") };
  if (n) facts["Works indexed in OpenAlex"] = n.toLocaleString("en-GB");
  return {
    collection: "journals-publishers",
    name,
    category: "Academic publishers",
    country,
    city: null,
    url,
    summary: `An academic publisher${country !== "INTL" ? ` based in ${countryName(country)}` : ""}${n ? `, with ${n.toLocaleString("en-GB")} works indexed in OpenAlex` : ""}.`,
    source: "OPENALEX",
    sourceId: facts["OpenAlex ID"],
    sourceUrl: p.id,
    licence: SOURCE_LICENCE.OPENALEX,
    details: { premium: { Publisher: name }, facts },
  };
}

// ── Wikidata ────────────────────────────────────────────────────────────────

/**
 * Wikidata classes we import ("instance of" exactly this class), and where each goes.
 * Only organisations with an official website, an English name, one country
 * and no "dissolved" date are listed.
 */
export const WIKIDATA_JOBS = [
  { qid: "Q155271", collection: "think-tanks", category: "Policy research centers", noun: "A think tank" },
  { qid: "Q955824", collection: "associations", category: "Academic societies", noun: "A learned society" },
  { qid: "Q829080", collection: "associations", category: "Professional networks", noun: "A professional association" },
  { qid: "Q2178147", collection: "associations", category: "Industry bodies", noun: "A trade association" },
  { qid: "Q157031", collection: "ngos-foundations", category: "Foundations", noun: "A foundation" },
  { qid: "Q708676", collection: "ngos-foundations", category: "Charitable organizations", noun: "A charitable organisation" },
  { qid: "Q1132207", collection: "accelerators", category: "Incubators", noun: "A business incubator" },
  { qid: "Q4086495", collection: "accelerators", category: "Startup accelerators", noun: "A startup accelerator" },
] as const;
export type WikidataJob = (typeof WIKIDATA_JOBS)[number];

/** The SPARQL query for one class. Each row is one item with one website and one country; mapWikidata groups them. */
export function wikidataQuery(qid: string): string {
  return `SELECT ?item ?label ?site ?cc ?inc WHERE { ?item wdt:P31 wd:${qid}; wdt:P856 ?site; rdfs:label ?label. FILTER(LANG(?label)="en") FILTER NOT EXISTS { ?item wdt:P576 [] } OPTIONAL { ?item wdt:P17 ?c. ?c wdt:P297 ?cc } OPTIONAL { ?item wdt:P571 ?inc } }`;
}

type Binding = Record<string, { value?: string } | undefined>;

/** Groups the query's rows by item and maps each item, skipping any without exactly one country. */
export function mapWikidata(rows: Binding[], job: WikidataJob): ImportedRecord[] {
  const items = new Map<string, { label: string; sites: Set<string>; ccs: Set<string>; years: number[] }>();
  for (const b of rows) {
    const id = b.item?.value?.split("/").pop();
    if (!id || !/^Q\d+$/.test(id)) continue;
    const it = items.get(id) ?? { label: clean(b.label?.value), sites: new Set(), ccs: new Set(), years: [] };
    if (b.site?.value) it.sites.add(b.site.value);
    if (b.cc?.value && /^[A-Z]{2}$/.test(b.cc.value)) it.ccs.add(b.cc.value);
    const y = Number(b.inc?.value?.match(/^(\d{4})-/)?.[1]);
    if (y > 0) it.years.push(y);
    items.set(id, it);
  }
  const out: ImportedRecord[] = [];
  for (const [id, it] of items) {
    const url = [...it.sites].map(websiteOf).filter((u): u is string => !!u).sort()[0];
    // A name that is just the Q-number means Wikidata has no English name yet.
    if (!it.label || /^Q\d+$/.test(it.label) || !url || it.ccs.size !== 1) continue;
    const country = [...it.ccs][0];
    const year = it.years.length ? Math.min(...it.years) : null;
    const facts: Record<string, string> = { "Wikidata ID": id };
    if (year) facts.Founded = String(year);
    out.push({
      collection: job.collection,
      name: it.label,
      category: job.category,
      country,
      city: null,
      url,
      summary: `${job.noun} based in ${countryInSentence(country)}${year ? `, founded in ${year}` : ""}.`,
      source: "WIKIDATA",
      sourceId: id,
      sourceUrl: `https://www.wikidata.org/wiki/${id}`,
      licence: SOURCE_LICENCE.WIKIDATA,
      details: { premium: {}, facts },
    });
  }
  return out;
}

// ── OpenAIRE ────────────────────────────────────────────────────────────────

const OPENAIRE_CATEGORY: Record<string, string> = {
  "Institutional Repository": "Institutional archives",
  "Publication Repository": "Open-access repositories",
  "Data Repository": "Research databases",
  "Thematic Repository": "Scholarly collections",
};

interface OpenAireDatasource {
  id?: string;
  officialName?: string;
  englishName?: string;
  websiteUrl?: string;
  type?: { value?: string };
  subjects?: string[];
  accessRights?: string;
  openaireCompatibility?: string;
}

/** OpenAIRE is read one country at a time (its records carry no country field), so the country comes from the query. */
export function mapOpenAire(d: OpenAireDatasource, country: string): ImportedRecord | null {
  const name = clean(d.englishName) || clean(d.officialName);
  const url = websiteOf(d.websiteUrl);
  if (!d.id || !name || !url || !/^[A-Z]{2}$/.test(country)) return null;
  const kind = clean(d.type?.value);
  const subjects = uniq((d.subjects ?? []).map(clean).filter((s) => s.length > 2 && !/^\{?null\}?$/i.test(s))).slice(0, 8);
  const premium: Record<string, string> = {};
  if (subjects.length) premium.Disciplines = subjects.join(", ");
  if (d.accessRights) premium["Access policies"] = `Access: ${clean(d.accessRights)}`;
  const facts: Record<string, string> = { "OpenAIRE ID": d.id };
  if (kind) facts["Repository type"] = kind;
  if (d.openaireCompatibility && !/not yet|^unknown/i.test(d.openaireCompatibility)) facts["OpenAIRE compatibility"] = clean(d.openaireCompatibility);
  const noun = kind ? kind.toLowerCase().replace(/^(\w)/, "a $1").replace(/^a ([aeiou])/, "an $1") : "a repository";
  return {
    collection: "repositories",
    name,
    category: OPENAIRE_CATEGORY[kind] ?? "Scholarly collections",
    country,
    city: null,
    url,
    summary: `${noun[0].toUpperCase()}${noun.slice(1)} in ${countryInSentence(country)}, listed in the OpenAIRE Graph.`,
    source: "OPENAIRE",
    sourceId: d.id,
    sourceUrl: `https://explore.openaire.eu/search/dataprovider?datasourceId=${encodeURIComponent(d.id)}`,
    licence: SOURCE_LICENCE.OPENAIRE,
    details: { premium, facts },
  };
}
