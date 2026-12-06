/**
 * Institutional, knowledge and business directories (checked 2026-12-05).
 *
 * Sixteen directories in three groups. Each one connects people with
 * organisations and resources rather than single opportunities, which the
 * Knowledge Directory at /directory already covers.
 *
 * Rules, kept in code rather than left to habit:
 *  - Every entry links to the organisation's own website. Names are text
 *    only: no logos, and no sign that anyone endorses this site.
 *  - Starter entries are "Source-listed": the name, link and category come
 *    from the organisation's own site. Nothing is "Officially verified" until
 *    someone has checked it and recorded the evidence.
 *  - Premium profile fields are described, never invented. A field only
 *    appears with a value once it has been compiled from an official source.
 *  - Sources: we only read a registry automatically where it publishes an
 *    official API or data download, within its licence. A public website is
 *    not treated as permission to extract data automatically.
 */

export type DirectoryGroupKey = "institutions" | "knowledge" | "business";

export const DIRECTORY_GROUPS: readonly { key: DirectoryGroupKey; label: string; blurb: string }[] = [
  { key: "institutions", label: "Global institutional and organizational directories", blurb: "Connect with the organisations behind research, policy, funding and social change." },
  { key: "knowledge", label: "Research, knowledge and intellectual asset directories", blurb: "Find where research is published, stored, measured and protected." },
  { key: "business", label: "Business, innovation and technology directories", blurb: "For founders, institutions and technology teams choosing partners and tools." },
];

/** How a registry can be used: an official API or download, or its official pages only (curated by hand). */
export type RegistryMethod = "API" | "DOWNLOAD" | "API_DOWNLOAD" | "PAGE";

export interface CollectionSource {
  name: string;
  /** Omitted when the source is each organisation's own website. */
  url?: string;
  method: RegistryMethod;
  /** What the registry's own terms say about reuse, in plain words. */
  licence: string;
}

export interface DirectoryCollection {
  key: string;
  group: DirectoryGroupKey;
  title: string;
  short: string;
  description: string;
  categories: readonly string[];
  /** Fields a Premium profile adds. Described only; never shown with invented values. */
  premium: readonly string[];
  /** A caution shown on every page of this directory, when one is needed. */
  caution?: string;
  sources: readonly CollectionSource[];
}

export const REGISTRY_METHOD_LABEL: Record<RegistryMethod, string> = {
  API: "Official API",
  DOWNLOAD: "Official data download",
  API_DOWNLOAD: "Official API and data download",
  PAGE: "Official pages only, curated by hand",
};

const ROR: CollectionSource = { name: "Research Organization Registry (ROR)", url: "https://ror.org/", method: "API_DOWNLOAD", licence: "Metadata released under CC0; location data from GeoNames under CC BY 4.0." };
const OPENALEX: CollectionSource = { name: "OpenAlex", url: "https://openalex.org/", method: "API_DOWNLOAD", licence: "Data released under CC0. Hosted API usage limits apply." };
const WIKIDATA: CollectionSource = { name: "Wikidata", url: "https://www.wikidata.org/", method: "API_DOWNLOAD", licence: "Structured data released under CC0." };

export const DIRECTORY_COLLECTIONS: readonly DirectoryCollection[] = [
  // ── A. Global institutions & organisations ────────────────────────────────
  {
    key: "organizations", group: "institutions",
    title: "Global Organizations & Institutions Directory", short: "Organizations & institutions",
    description: "Universities, NGOs, foundations, research institutes, government agencies, development organizations, think tanks, and international institutions.",
    categories: ["Universities", "NGOs", "Foundations", "Research institutes", "Government agencies", "Development organizations", "Think tanks", "International institutions"],
    premium: ["Mandates", "Locations", "Leadership", "Areas of operation", "Programs", "Official contacts", "Partnerships", "Eligibility"],
    sources: [ROR, OPENALEX, WIKIDATA, { name: "UN System Chart", url: "https://www.un.org/en/about-us/un-system", method: "PAGE", licence: "Official page; used for reference only." }],
  },
  {
    key: "associations", group: "institutions",
    title: "Professional Associations & Membership Directory", short: "Associations & memberships",
    description: "International associations, academic societies, professional networks, industry bodies and specialist communities.",
    categories: ["International associations", "Academic societies", "Professional networks", "Industry bodies", "Specialist communities"],
    premium: ["Membership requirements", "Benefits", "Fees", "Professional recognition", "Application routes"],
    sources: [WIKIDATA, ROR, { name: "Union of International Associations", url: "https://uia.org/", method: "PAGE", licence: "Subscription database; not reused. Official pages for reference only." }],
  },
  {
    key: "think-tanks", group: "institutions",
    title: "Think Tanks & Policy Institutes Directory", short: "Think tanks & policy",
    description: "Policy research centers, economic institutes, geopolitical research groups, public policy organizations and independent research institutions.",
    categories: ["Policy research centers", "Economic institutes", "Geopolitical research groups", "Public policy organizations", "Independent research institutions"],
    premium: ["Research areas", "Publications", "Experts", "Projects", "Collaboration opportunities"],
    sources: [ROR, OPENALEX, WIKIDATA, { name: "On Think Tanks: Open Think Tank Directory", url: "https://onthinktanks.org/open-think-tank-directory/", method: "PAGE", licence: "Official pages; curated by hand, no automated extraction." }],
  },
  {
    key: "ngos-foundations", group: "institutions",
    title: "NGOs, Foundations & Social Impact Directory", short: "NGOs & foundations",
    description: "Charitable organizations, social enterprises, humanitarian groups, community organizations and foundations.",
    categories: ["Charitable organizations", "Social enterprises", "Humanitarian groups", "Community organizations", "Foundations"],
    premium: ["Geographic coverage", "Beneficiaries", "Programmes", "Impact reports", "Funding activities", "Partnership opportunities"],
    caution: "A listing is not a recommendation to donate. Check the organisation's registration with its national charity regulator.",
    sources: [
      { name: "IATI Registry", url: "https://iatiregistry.org/", method: "API_DOWNLOAD", licence: "Open data published by each organisation under its stated licence." },
      { name: "Charity Commission for England and Wales: register of charities", url: "https://register-of-charities.charitycommission.gov.uk/", method: "DOWNLOAD", licence: "Data download under the Open Government Licence." },
      { name: "US IRS Exempt Organizations Business Master File", url: "https://www.irs.gov/charities-non-profits/exempt-organizations-business-master-file-extract-eo-bmf", method: "DOWNLOAD", licence: "US government public data." },
      WIKIDATA,
    ],
  },
  {
    key: "research-centers", group: "institutions",
    title: "Research Centers & Laboratories Directory", short: "Research centres & labs",
    description: "University laboratories, independent research centers, scientific facilities and specialized research institutes.",
    categories: ["University laboratories", "Independent research centers", "Scientific facilities", "Specialized research institutes"],
    premium: ["Research capabilities", "Disciplines", "Equipment or facilities", "Collaboration policies", "Published work"],
    sources: [ROR, OPENALEX],
  },

  // ── B. Research, knowledge & intellectual assets ──────────────────────────
  {
    key: "repositories", group: "knowledge",
    title: "Global Research Repository Directory", short: "Research repositories",
    description: "Open-access repositories, institutional archives, research databases, preprint servers and scholarly collections.",
    categories: ["Open-access repositories", "Institutional archives", "Research databases", "Preprint servers", "Scholarly collections"],
    premium: ["Disciplines", "Indexing or repository coverage", "Deposit requirements", "Access policies", "Persistent identifiers"],
    sources: [
      { name: "re3data: Registry of Research Data Repositories", url: "https://www.re3data.org/", method: "API", licence: "Metadata released under CC0." },
      { name: "OpenDOAR (Jisc)", url: "https://v2.sherpa.ac.uk/opendoar/", method: "API", licence: "Official API with a registered key, within Jisc's terms." },
      { name: "OpenAIRE Graph", url: "https://graph.openaire.eu/", method: "API", licence: "Data under CC BY 4.0, credited on each entry. Not endorsed by OpenAIRE." },
      OPENALEX,
    ],
  },
  {
    key: "datasets", group: "knowledge",
    title: "Global Datasets & Open Data Directory", short: "Datasets & open data",
    description: "Government datasets, scientific datasets, economic indicators, demographic data, climate data and public data portals.",
    categories: ["Government datasets", "Scientific datasets", "Economic indicators", "Demographic data", "Climate data", "Public data portals"],
    premium: ["Formats", "Geographic coverage", "Update frequency", "Licensing", "APIs", "Documentation"],
    sources: [
      { name: "re3data: Registry of Research Data Repositories", url: "https://www.re3data.org/", method: "API", licence: "Metadata released under CC0." },
      { name: "data.europa.eu", url: "https://data.europa.eu/", method: "API", licence: "Catalogue metadata open for reuse under the portal's legal notice." },
      { name: "Data.gov catalogue", url: "https://catalog.data.gov/", method: "API", licence: "US government catalogue metadata." },
    ],
  },
  {
    key: "journals-publishers", group: "knowledge",
    title: "Academic Journals & Publishers Directory", short: "Journals & publishers",
    description: "Scholarly journals, university presses, academic publishers, disciplinary publications and open-access journals.",
    categories: ["Scholarly journals", "University presses", "Academic publishers", "Disciplinary publications", "Open-access journals"],
    premium: ["Scope", "Publisher", "Publication frequency", "Peer-review policy", "Fees", "Editorial policies", "Indexing claims verified against authoritative registries"],
    caution: "Indexing claims are only shown once checked against the registry itself (for example DOAJ, ISSN or Crossref), never taken from a journal's own website.",
    sources: [
      { name: "Directory of Open Access Journals (DOAJ)", url: "https://doaj.org/", method: "API_DOWNLOAD", licence: "Journal metadata under CC BY-SA 4.0; article metadata under CC0." },
      { name: "Crossref", url: "https://www.crossref.org/", method: "API", licence: "Bibliographic metadata openly available through the REST API." },
      { name: "ROAD (ISSN International Centre)", url: "https://road.issn.org/", method: "PAGE", licence: "Free subset of the ISSN Register; official pages for reference." },
      OPENALEX,
    ],
  },
  {
    key: "ip-innovation", group: "knowledge",
    title: "Intellectual Property & Innovation Resources Directory", short: "IP & innovation",
    description: "Patent databases, technology-transfer offices, innovation registries, open-source licenses and intellectual-property resources.",
    categories: ["Patent databases", "Technology-transfer offices", "Innovation registries", "Open-source licenses", "Intellectual-property resources"],
    premium: ["Database coverage", "Search capabilities", "Licensing information", "Technology commercialization resources"],
    caution: "This directory is for finding resources. It is not legal advice.",
    sources: [
      { name: "SPDX License List", url: "https://spdx.org/licenses/", method: "DOWNLOAD", licence: "Licence list data released under CC0." },
      { name: "WIPO Directory of Intellectual Property Offices", url: "https://www.wipo.int/directory/en/", method: "PAGE", licence: "Official pages; curated by hand." },
      { name: "EPO Open Patent Services", url: "https://www.epo.org/en/searching-for-patents/data/web-services/ops", method: "API", licence: "Official API under the EPO's fair-use terms." },
    ],
  },
  {
    key: "research-tools", group: "knowledge",
    title: "Research Tools & Methodology Directory", short: "Research tools",
    description: "Statistical software, qualitative research tools, survey platforms, citation managers, systematic-review tools and research protocols.",
    categories: ["Statistical software", "Qualitative research tools", "Survey platforms", "Citation managers", "Systematic-review tools", "Research protocols"],
    premium: ["Capabilities", "Supported methodologies", "Pricing tiers", "Integrations", "Licensing"],
    sources: [{ name: "Each tool's official website", method: "PAGE", licence: "Official pages; curated by hand." }],
  },
  {
    key: "infrastructure", group: "knowledge",
    title: "Research Infrastructure & Scientific Facilities Directory", short: "Research infrastructure",
    description: "Testing facilities, specialised equipment, computing resources, laboratories and research infrastructure.",
    categories: ["Testing facilities", "Specialized equipment", "Computing resources", "Laboratories", "Research infrastructure"],
    premium: ["Services", "Access requirements", "Facility capabilities", "Collaboration procedures"],
    sources: [
      { name: "MERIL: Mapping of the European Research Infrastructure Landscape", url: "https://portal.meril.eu/", method: "PAGE", licence: "Open-access portal; curated by hand." },
      { name: "ESFRI Roadmap", url: "https://www.esfri.eu/", method: "PAGE", licence: "Official publications; used for reference." },
      ROR,
    ],
  },

  // ── C. Business, innovation & technology ──────────────────────────────────
  {
    key: "accelerators", group: "business",
    title: "Startup Incubators & Accelerators Directory", short: "Incubators & accelerators",
    description: "Startup accelerators, incubators, innovation hubs, venture studios and entrepreneurship programs.",
    categories: ["Startup accelerators", "Incubators", "Innovation hubs", "Venture studios", "Entrepreneurship programs"],
    premium: ["Investment or support model", "Eligibility", "Application cycles", "Sectors", "Locations"],
    caution: "A listing does not suggest acceptance into any programme. Check terms, including any equity taken, on the official site.",
    sources: [{ name: "Each programme's official website", method: "PAGE", licence: "Official pages; curated by hand." }, WIKIDATA],
  },
  {
    key: "investors", group: "business",
    title: "Venture Capital & Impact Investment Directory", short: "Venture & impact investment",
    description: "Venture funds, impact investors, development finance organizations and startup investment networks.",
    categories: ["Venture funds", "Impact investors", "Development finance organizations", "Startup investment networks"],
    premium: ["Investment thesis", "Sectors", "Stages", "Geography", "Official submission processes"],
    caution: "No listing implies that funding is available or likely. Only approach investors through their own official channels.",
    sources: [{ name: "Each investor's official website", method: "PAGE", licence: "Official pages; curated by hand." }, WIKIDATA],
  },
  {
    key: "enterprise-software", group: "business",
    title: "Enterprise Software & Technology Directory", short: "Enterprise software",
    description: "CRM, ERP, workflow automation, data analytics, business intelligence, project management and enterprise platforms.",
    categories: ["CRM", "ERP", "Workflow automation", "Data analytics", "Business intelligence", "Project management", "Enterprise platforms"],
    premium: ["Features", "Integrations", "Pricing models", "Deployment types", "Target use cases"],
    caution: "Listings are not reviews or rankings, and no vendor pays to appear.",
    sources: [{ name: "Each vendor's official website", method: "PAGE", licence: "Official pages; curated by hand." }],
  },
  {
    key: "ai-tools", group: "business",
    title: "AI Tools, Models & Infrastructure Directory", short: "AI tools & models",
    description: "AI research platforms, models, APIs, open-source frameworks, evaluation tools and developer infrastructure.",
    categories: ["AI research platforms", "Models", "APIs", "Open-source frameworks", "Evaluation tools", "Developer infrastructure"],
    premium: ["Capabilities", "Licensing", "Technical documentation", "Supported integrations", "Data handling policies"],
    caution: "Listings are not reviews or rankings. Check each provider's own terms and data policies before use.",
    sources: [{ name: "Each provider's official website and documentation", method: "PAGE", licence: "Official pages; curated by hand." }],
  },
  {
    key: "service-providers", group: "business",
    title: "Business Service Providers Directory", short: "Service providers",
    description: "Consulting firms, research agencies, audit providers, technology implementation companies and specialist service providers.",
    categories: ["Consulting firms", "Research agencies", "Audit providers", "Technology implementation companies", "Specialist service providers"],
    premium: ["Service scope", "Industries", "Locations", "Credentials", "Independently sourced evidence of experience"],
    caution: "Listings are not recommendations. Evidence of experience is only shown when it comes from an independent source.",
    sources: [{ name: "Each firm's official website", method: "PAGE", licence: "Official pages; curated by hand." }, WIKIDATA],
  },
];

export const COLLECTION_KEYS: readonly string[] = DIRECTORY_COLLECTIONS.map((c) => c.key);

export function collectionByKey(key: string | null | undefined): DirectoryCollection | undefined {
  return DIRECTORY_COLLECTIONS.find((c) => c.key === key);
}

export function collectionsInGroup(group: DirectoryGroupKey): DirectoryCollection[] {
  return DIRECTORY_COLLECTIONS.filter((c) => c.group === group);
}

/** Shown wherever entries are listed, like the Knowledge Directory's disclaimer. */
export function directoriesDisclaimer(publisher: string): string {
  return `Listing an organisation or resource does not mean ${publisher} endorses, accredits or guarantees it, or that it endorses ${publisher}. Always use the organisation's official website. No one pays to be listed, and ${publisher} never charges a fee to contact anyone through these directories.`;
}

/** What every entry shows. */
export const ENTRY_FIELDS: readonly string[] = [
  "Name and official website",
  "Category and headquarters country",
  "A short summary in our own words",
  "How far it has been checked",
  "The date it was last compiled",
  "Where the directory's data comes from",
];

/** The Knowledge Directory's three labels, worded for organisations. "{org}" is the site's own name. */
const ENTRY_VERIFICATION_HELP: Record<"VERIFIED" | "SOURCE_LISTED" | "COMMUNITY", string> = {
  VERIFIED: "{org} checked every key fact against the organisation's own website and recorded the evidence. Re-checked at least every 30 days.",
  SOURCE_LISTED: "Taken from the organisation's own website (checked before listing) or read automatically from an open registry such as ROR or DOAJ (not checked by hand). Always confirm details on the official site.",
  COMMUNITY: "Suggested by a member of the public and given a basic review. Treat with extra care and confirm everything on the official site.",
};
export function entryVerificationHelp(v: string, org: string): string {
  return (ENTRY_VERIFICATION_HELP[v as keyof typeof ENTRY_VERIFICATION_HELP] ?? ENTRY_VERIFICATION_HELP.COMMUNITY).replace("{org}", org);
}
