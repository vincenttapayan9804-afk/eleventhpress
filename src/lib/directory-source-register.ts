/**
 * Source register for the Knowledge Directory (checked 2026-12-05).
 *
 * The rule: we only read a source automatically when the organisation
 * publishes an official API or feed for that purpose, and only within its
 * terms. A public website is NOT treated as permission to extract data
 * automatically. Sources without an official feed are registered by their
 * official opportunity page and curated by hand.
 *
 * "method" says what the organisation officially offers; "automation" says
 * what we actually do. Nothing here is switched on automatically: a feed is
 * only read once someone has checked its current terms.
 */

export type SourceMethod = "API" | "RSS" | "API_RSS" | "OAI_PMH" | "PAGE";
/** FEED_AVAILABLE: an official API or feed exists; may be read within its terms once checked. MANUAL: no official feed, so hand-curated only. */
export type SourceAutomation = "FEED_AVAILABLE" | "MANUAL";
/** LISTINGS: a source of opportunities. ENRICHMENT: research metadata used to add detail, not a source of listings. */
export type SourceUse = "LISTINGS" | "ENRICHMENT";

export interface RegisterSource {
  key: string;
  name: string;
  organisation: string;
  /** Official page where opportunities are announced. */
  page: string;
  group: RegisterGroup;
  focus: string;
  method: SourceMethod;
  automation: SourceAutomation;
  use: SourceUse;
  /** Official documentation or feed addresses, only from the organisation's own site. */
  links?: { label: string; url: string }[];
  note?: string;
  /** Catalogue key of the matching directory listing, when there is one. */
  listingKey?: string;
}

export const REGISTER_GROUPS = [
  { key: "research", label: "Research, Grants & Scientific Opportunities" },
  { key: "scholarships", label: "Scholarships & Educational Funding" },
  { key: "events", label: "Global Events, Conferences & Professional Development" },
  { key: "open-knowledge", label: "Open Knowledge & Education" },
  { key: "careers", label: "Careers, Innovation & Entrepreneurship" },
  { key: "universities", label: "Free Courses from Leading Universities" },
  { key: "international", label: "International Organisations, Laboratories, Companies & NGOs" },
] as const;
export type RegisterGroup = (typeof REGISTER_GROUPS)[number]["key"];

export const METHOD_LABEL: Record<SourceMethod, string> = {
  API: "Official API",
  RSS: "Official RSS feed",
  API_RSS: "Official API and RSS",
  OAI_PMH: "Official API and OAI-PMH",
  PAGE: "Official page only",
};
export const AUTOMATION_LABEL: Record<SourceAutomation, string> = {
  FEED_AVAILABLE: "Feed may be used within its terms",
  MANUAL: "Curated by hand",
};

const P = (key: string, name: string, organisation: string, page: string, group: RegisterGroup, focus: string, extra: Partial<RegisterSource> = {}): RegisterSource => ({
  key, name, organisation, page, group, focus, method: "PAGE", automation: "MANUAL", use: "LISTINGS", ...extra,
});

export const SOURCE_REGISTER: readonly RegisterSource[] = [
  // ── Research ─────────────────────────────────────────────────────────────
  P("grants-gov", "Grants.gov", "US federal government", "https://www.grants.gov/search-grants", "research", "US federal grants", {
    method: "API_RSS", automation: "FEED_AVAILABLE", listingKey: "grants-gov",
    links: [{ label: "API guide", url: "https://www.grants.gov/api/api-guide" }, { label: "RSS feeds", url: "https://www.grants.gov/connect/rss-feeds" }],
    note: "We read posted opportunities daily through the public search endpoint, which needs no key. The guide says other API uses need a key from the Grants.gov help desk.",
  }),
  P("nsf", "National Science Foundation", "NSF", "https://www.nsf.gov/funding/opportunities", "research", "Research funding and scientific programmes", {
    method: "RSS", automation: "FEED_AVAILABLE", listingKey: "nsf-funding",
    links: [{ label: "RSS feeds", url: "https://www.nsf.gov/rss/index.jsp" }],
    note: "NSF opportunities are also published on Grants.gov, which we read daily.",
  }),
  P("eu-ftp", "EU Funding & Tenders Portal", "European Commission", "https://ec.europa.eu/info/funding-tenders/opportunities/portal/screen/opportunities/calls-for-proposals", "research", "European research and innovation funding", {
    method: "API", automation: "FEED_AVAILABLE", listingKey: "eu-funding-tenders",
    links: [{ label: "Public APIs", url: "https://ec.europa.eu/info/funding-tenders/opportunities/portal/screen/support/apis" }, { label: "Portal guide", url: "https://webgate.ec.europa.eu/funding-tenders-opportunities/display/OM/Online+Manual" }],
    note: "The portal documents public REST APIs that \"any external system can call\" for its calls for proposals. We read open and forthcoming topics daily; Commission content is reused with credit under its legal notice.",
  }),
  P("nih", "NIH Guide for Grants and Contracts", "National Institutes of Health", "https://grants.nih.gov/funding/nih-guide-for-grants-and-contracts", "research", "Biomedical research funding", {
    method: "RSS", automation: "FEED_AVAILABLE", listingKey: "nih-grants",
    links: [{ label: "Subscribe page", url: "https://grants.nih.gov/funding/nih-guide-for-grants-and-contracts/subscribe" }, { label: "Funding opportunities feed", url: "https://grants.nih.gov/grants/guide/newsfeed/fundingopps.xml" }],
  }),
  P("openalex", "OpenAlex", "OurResearch", "https://openalex.org/", "research", "Research institutions, scholarly works and topics", {
    method: "API", automation: "FEED_AVAILABLE", use: "ENRICHMENT", listingKey: "openalex",
    links: [{ label: "API documentation", url: "https://docs.openalex.org/" }],
    note: "Research metadata, not an opportunity database. Used for research intelligence and finding institutions.",
  }),
  P("crossref", "Crossref", "Crossref", "https://www.crossref.org/", "research", "Publication and funding metadata", {
    method: "API", automation: "FEED_AVAILABLE", use: "ENRICHMENT",
    links: [{ label: "REST API", url: "https://www.crossref.org/documentation/retrieve-metadata/rest-api/" }],
    note: "Research metadata, not an opportunity database. Used to enrich listings and records.",
  }),
  P("ukri", "UK Research and Innovation", "UKRI", "https://www.ukri.org/opportunity/", "research", "UK research funding", { listingKey: "ukri-funding" }),
  P("erc", "European Research Council", "ERC", "https://erc.europa.eu/apply-grant", "research", "Frontier research grants", { listingKey: "erc-starting" }),
  P("wellcome", "Wellcome", "Wellcome Trust", "https://wellcome.org/research-funding/schemes", "research", "Health research funding", { listingKey: "wellcome-funding" }),

  // ── Scholarships ─────────────────────────────────────────────────────────
  P("erasmus-plus", "Erasmus+", "European Commission", "https://erasmus-plus.ec.europa.eu/opportunities", "scholarships", "International education and mobility", { listingKey: "erasmus-plus" }),
  P("daad", "DAAD", "German Academic Exchange Service", "https://www2.daad.de/deutschland/stipendium/datenbank/en/21148-scholarship-database/", "scholarships", "German academic scholarships", { listingKey: "daad" }),
  P("fulbright", "Fulbright", "US Department of State", "https://foreign.fulbrightonline.org/", "scholarships", "International educational exchange", { listingKey: "fulbright-foreign", note: "Run country by country; each country page sets its own dates." }),
  P("chevening", "Chevening", "UK Foreign, Commonwealth & Development Office", "https://www.chevening.org/scholarships/", "scholarships", "UK scholarships", { listingKey: "chevening" }),
  P("csc", "Commonwealth Scholarship Commission", "CSC in the UK", "https://cscuk.fcdo.gov.uk/scholarships/", "scholarships", "Commonwealth scholarships", { listingKey: "commonwealth-uk" }),
  P("australia-awards", "Australia Awards", "Australian Government", "https://www.dfat.gov.au/people-to-people/australia-awards", "scholarships", "International scholarships", { listingKey: "australia-awards", note: "Run through official country pages." }),
  P("mext", "MEXT Scholarships", "Government of Japan", "https://www.studyinjapan.go.jp/en/smap-stopj-applications-scholarship.html", "scholarships", "Japanese government scholarships", { listingKey: "mext", note: "Announced through Japanese embassies and the ministry." }),
  P("world-bank-scholarships", "World Bank scholarships", "World Bank Group", "https://www.worldbank.org/en/programs/scholarships", "scholarships", "Educational and development programmes", { listingKey: "jj-wbgsp" }),

  // ── Events ───────────────────────────────────────────────────────────────
  P("unesco-events", "UNESCO", "UNESCO", "https://www.unesco.org/en/events", "events", "Education, culture and science events", { listingKey: "unesco-events" }),
  P("un-events", "United Nations", "United Nations", "https://www.un.org/en/events", "events", "International events and public forums", { listingKey: "un-web-tv" }),
  P("who-events", "World Health Organization", "WHO", "https://www.who.int/news-room/events", "events", "Health events and professional learning", { listingKey: "who-events" }),
  P("ieee-events", "IEEE", "IEEE", "https://www.ieee.org/conferences/index.html", "events", "Engineering and technology conferences", { listingKey: "ieee-conferences" }),
  P("acm-events", "ACM", "Association for Computing Machinery", "https://www.acm.org/conferences", "events", "Computing and research conferences", { listingKey: "acm-conferences" }),
  P("ec-events", "European Commission", "European Commission", "https://commission.europa.eu/events_en", "events", "Research, policy and innovation events", { listingKey: "ec-events" }),
  P("wef-events", "World Economic Forum", "World Economic Forum", "https://www.weforum.org/events/", "events", "Global leadership and industry events", { listingKey: "wef-events" }),

  // ── Open knowledge ───────────────────────────────────────────────────────
  P("mit-ocw", "MIT OpenCourseWare", "MIT", "https://ocw.mit.edu/", "open-knowledge", "Free university courses", { listingKey: "mit-ocw" }),
  P("openlearn", "OpenLearn", "The Open University", "https://www.open.edu/openlearn/", "open-knowledge", "Free educational courses", { listingKey: "openlearn" }),
  P("oer-commons", "OER Commons", "ISKME", "https://oercommons.org/", "open-knowledge", "Open educational resources", {
    listingKey: "oer-commons", note: "Its API is offered to partners rather than published openly, so it is hand-curated.",
  }),
  P("doaj", "DOAJ", "Directory of Open Access Journals", "https://doaj.org/", "open-knowledge", "Open-access journals", {
    method: "API", automation: "FEED_AVAILABLE", listingKey: "doaj", links: [{ label: "API documentation", url: "https://doaj.org/api/docs" }],
  }),
  P("europe-pmc", "Europe PMC", "EMBL-EBI", "https://europepmc.org/", "open-knowledge", "Biomedical research publications", {
    method: "API", automation: "FEED_AVAILABLE", listingKey: "europe-pmc", links: [{ label: "REST API", url: "https://europepmc.org/RestfulWebService" }],
  }),
  P("zenodo", "Zenodo", "CERN and OpenAIRE", "https://zenodo.org/", "open-knowledge", "Open research datasets and publications", {
    method: "OAI_PMH", automation: "FEED_AVAILABLE", listingKey: "zenodo", links: [{ label: "Developer documentation", url: "https://developers.zenodo.org/" }],
  }),
  P("unesco-oer", "UNESCO open resources", "UNESCO", "https://www.unesco.org/en/open-educational-resources", "open-knowledge", "Open educational resources and data", { listingKey: "unesdoc" }),

  // ── Careers and innovation ───────────────────────────────────────────────
  P("euraxess", "EURAXESS", "European Commission", "https://euraxess.ec.europa.eu/jobs/search", "careers", "Research careers and mobility", {
    listingKey: "euraxess", note: "We found no official feed or API, so it is hand-curated.",
  }),
  P("un-careers", "UN Careers", "United Nations", "https://careers.un.org/", "careers", "International employment", { listingKey: "un-careers" }),
  P("unv", "UN Volunteers", "UNV", "https://app.unv.org/", "careers", "Volunteer opportunities", { listingKey: "unv-online" }),
  P("eit", "EIT", "European Institute of Innovation and Technology", "https://eit.europa.eu/our-activities/opportunities", "careers", "Innovation and entrepreneurship", { listingKey: "eit-jumpstarter" }),
  P("startup-world-cup", "Startup World Cup", "Pegasus Tech Ventures", "https://www.startupworldcup.io/", "careers", "Startup competitions", { listingKey: "startup-world-cup" }),
  P("mit-solve", "MIT Solve", "MIT", "https://solve.mit.edu/challenges", "careers", "Social innovation challenges", { listingKey: "mit-solve" }),

  // ── Leading universities: free courses ───────────────────────────────────
  P("harvard", "Harvard University", "Harvard", "https://pll.harvard.edu/catalog?price%5B1%5D=free", "universities", "Free online courses and HarvardX", { listingKey: "harvard-free-courses" }),
  P("yale", "Yale University", "Yale", "https://oyc.yale.edu/", "universities", "Open Yale Courses and Coursera", { listingKey: "open-yale" }),
  P("princeton", "Princeton University", "Princeton", "https://www.coursera.org/princeton", "universities", "Online courses, free to audit", { listingKey: "princeton-coursera" }),
  P("columbia", "Columbia University", "Columbia", "https://www.edx.org/school/columbiax", "universities", "ColumbiaX online courses", { listingKey: "columbiax-edx" }),
  P("penn", "University of Pennsylvania", "Penn", "https://www.coursera.org/penn", "universities", "Online courses, free to audit", { listingKey: "penn-coursera" }),
  P("mit", "MIT", "MIT", "https://openlearninglibrary.mit.edu/", "universities", "OpenCourseWare, Open Learning Library and MITx", { listingKey: "mit-open-learning-library" }),
  P("stanford", "Stanford University", "Stanford", "https://see.stanford.edu/", "universities", "Stanford Online and Engineering Everywhere", { listingKey: "stanford-see" }),
  P("berkeley", "UC Berkeley", "University of California, Berkeley", "https://www.edx.org/school/uc-berkeleyx", "universities", "BerkeleyX online courses", { listingKey: "berkeleyx-edx" }),
  P("oxford", "University of Oxford", "Oxford", "https://podcasts.ox.ac.uk/", "universities", "Free lectures and podcasts", { listingKey: "oxford-podcasts" }),
  P("cambridge", "University of Cambridge", "Cambridge", "https://isaacscience.org/", "universities", "Isaac Science problem-solving", { listingKey: "isaac-science" }),
  P("eth", "ETH Zurich", "ETH Zurich", "https://video.ethz.ch/lectures.html", "universities", "Recorded lectures", { listingKey: "eth-video-portal" }),
  P("utokyo", "University of Tokyo", "UTokyo", "https://ocw.u-tokyo.ac.jp/en/", "universities", "OpenCourseWare", { listingKey: "utokyo-ocw" }),
  P("tu-delft", "TU Delft", "Delft University of Technology", "https://ocw.tudelft.nl/", "universities", "OpenCourseWare", { listingKey: "tu-delft-ocw" }),

  // ── International organisations, labs, companies and NGOs ────────────────
  P("cern", "CERN", "European Organization for Nuclear Research", "https://careers.cern/", "international", "Jobs, fellowships and student programmes", { listingKey: "cern-careers" }),
  P("embl", "EMBL", "European Molecular Biology Laboratory", "https://www.embl.org/jobs/", "international", "Research jobs, PhD and postdoc programmes", { listingKey: "embl-jobs" }),
  P("esa", "European Space Agency", "ESA", "https://www.esa.int/About_Us/Careers_at_ESA", "international", "Jobs and Young Graduate Trainees", { listingKey: "esa-careers" }),
  P("iaea", "IAEA", "International Atomic Energy Agency", "https://www.iaea.org/about/employment", "international", "Jobs, internships and fellowships", { listingKey: "iaea-msc-fellowship" }),
  P("ictp", "ICTP", "Abdus Salam ICTP", "https://www.ictp.it/opportunities", "international", "Physics and mathematics training", { listingKey: "ictp-opportunities" }),
  P("nasa", "NASA", "NASA", "https://intern.nasa.gov/", "international", "Internships", { listingKey: "nasa-internships" }),
  P("unesco-jobs", "UNESCO careers", "UNESCO", "https://careers.unesco.org/", "international", "UN jobs and internships", { listingKey: "unesco-careers" }),
  P("wfp", "World Food Programme", "WFP", "https://www.wfp.org/careers", "international", "UN jobs and internships", { listingKey: "wfp-careers" }),
  P("unhcr", "UNHCR", "UN Refugee Agency", "https://www.unhcr.org/careers", "international", "UN jobs and internships", { listingKey: "unhcr-careers" }),
  P("ilo", "International Labour Organization", "ILO", "https://jobs.ilo.org/", "international", "UN jobs and internships", { listingKey: "ilo-jobs" }),
  P("wto", "World Trade Organization", "WTO", "https://www.wto.org/english/thewto_e/vacan_e/vacan_e.htm", "international", "Jobs and Young Professionals", { listingKey: "wto-vacancies" }),
  P("afdb", "African Development Bank", "AfDB", "https://www.afdb.org/en/about-us/careers", "international", "Jobs and Young Professionals", { listingKey: "afdb-careers" }),
  P("msf", "Médecins Sans Frontières", "MSF", "https://www.msf.org/work-msf", "international", "Humanitarian roles", { listingKey: "msf-work" }),
  P("irc", "International Rescue Committee", "IRC", "https://www.rescue.org/careers", "international", "Humanitarian roles", { listingKey: "irc-careers" }),
  P("google", "Google", "Google", "https://www.google.com/about/careers/applications/students/", "international", "Student and graduate programmes", { listingKey: "google-students" }),
  P("microsoft", "Microsoft", "Microsoft", "https://careers.microsoft.com/v2/global/en/students.html", "international", "Student and graduate programmes", { listingKey: "microsoft-students" }),
];
