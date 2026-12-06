/**
 * The curated catalogue: listings from well-known, reputable organisers
 * (governments, the EU and UN, universities, established foundations and
 * non-profits) that the directory publishes automatically as
 * "Source-listed".
 *
 * Rules for every entry:
 * - Facts come from the organiser's own pages or official announcements,
 *   checked on CATALOGUE_CHECKED_ON. Summaries are in our own words.
 * - A date is only included when it was published by the organiser. When
 *   the next round hasn't been announced, the entry carries the last
 *   confirmed deadline (so it shows as Closed) and says so in plain words.
 * - Nothing that charges to apply, guarantees places or hides its organiser.
 *
 * Changing an entry? Bump CATALOGUE_UPDATED so live sites pick it up on
 * the next visit instead of waiting for the nightly run.
 */
import { deadlineToUtc, zonedToUtc, type Format, type Funding, type Selection } from "@/lib/knowledge-directory";
import { MORE_CATALOGUE } from "@/lib/knowledge-directory-catalogue-more";
import { GLOBAL_CATALOGUE } from "@/lib/knowledge-directory-catalogue-global";
import { CURATED_CATALOGUE } from "@/lib/knowledge-directory-catalogue-curated";
import { COURSE_CATALOGUE } from "@/lib/knowledge-directory-catalogue-courses";

export const CATALOGUE_CHECKED_ON = "2026-12-06";
/** Bump whenever entries change. Sites resync once their last run is older than this. */
export const CATALOGUE_UPDATED = "2026-12-06T19:00:00Z";

export interface CatalogueEntry {
  key: string;
  title: string;
  organiserName: string;
  organiserUrl?: string;
  officialUrl: string;
  /** The official page the dates were checked on, when it isn't officialUrl. */
  sourceUrl?: string;
  area: string;
  areas?: string[];
  subtype?: string;
  summary: string;
  howToApply?: string;
  funding: Funding;
  coverage?: string[];
  fundingNote?: string;
  hasFee?: boolean | null;
  feeNote?: string;
  selection: Selection;
  format: Format;
  eligibleCountries?: string[];
  eligibilityNote?: string;
  levels?: string[];
  fields?: string[];
  languages?: string[];
  location?: string;
  /** Local date ("2027-02-15") or date and time ("2027-02-15T10:00") in `timezone`. */
  opens?: string;
  /** A bare date means the end of that day in `timezone`. */
  closes?: string;
  rolling?: boolean;
  timezone?: string;
  starts?: string;
  ends?: string;
}

const NEXT_ROUND = "The next round's dates haven't been announced yet. The dates shown are from the last round.";

const CORE_CATALOGUE: readonly CatalogueEntry[] = [
  // ── Scholarships ──────────────────────────────────────────────────────────
  {
    key: "commonwealth-shared", title: "Commonwealth Shared Scholarships", organiserName: "Commonwealth Scholarship Commission in the UK",
    organiserUrl: "https://cscuk.fcdo.gov.uk/", officialUrl: "https://cscuk.fcdo.gov.uk/scholarships/commonwealth-shared-scholarships/",
    area: "scholarships", areas: ["mobility"], subtype: "Master's scholarship",
    summary: "Master's study at a participating UK university for talented people from eligible Commonwealth countries who couldn't otherwise afford to study in the UK. Funded jointly by the UK government and the universities.",
    howToApply: "Apply for a place on an eligible master's course at a participating UK university, then submit the scholarship application through the Commission's online system before the deadline. Universities choose who to nominate.",
    funding: "FULLY_FUNDED", coverage: ["TUITION", "LIVING", "TRAVEL"], fundingNote: "Covers tuition, a living allowance and return travel, as set out by the Commission.", hasFee: false,
    selection: "COMPETITIVE", format: "IN_PERSON", location: "United Kingdom",
    eligibilityNote: "Citizens of eligible low- and middle-income Commonwealth countries who live there and couldn't afford UK study without the scholarship. Master's courses only. Check the official list of eligible countries.",
    levels: ["MASTERS"], fields: ["ANY"], languages: ["en"],
    opens: "2026-11-10", closes: "2026-12-08T16:00", timezone: "Europe/London",
  },
  {
    key: "gates-cambridge", title: "Gates Cambridge Scholarships", organiserName: "Gates Cambridge Trust, University of Cambridge",
    organiserUrl: "https://www.gatescambridge.org/", officialUrl: "https://www.gatescambridge.org/apply/", sourceUrl: "https://www.gatescambridge.org/apply/timeline/",
    area: "scholarships", areas: ["research"], subtype: "Postgraduate scholarship",
    summary: "Full-cost scholarships for outstanding applicants from outside the UK to study a full-time postgraduate degree at the University of Cambridge, with a commitment to improving the lives of others.",
    howToApply: "Apply for your Cambridge course and tick the Gates Cambridge box in the same application. There's no separate form. Your course's funding deadline is the one that counts.",
    funding: "FULLY_FUNDED", coverage: ["TUITION", "LIVING", "TRAVEL", "INSURANCE"], fundingNote: "Covers the full cost of study, as set out by the Trust.", hasFee: null,
    selection: "COMPETITIVE", format: "IN_PERSON", location: "Cambridge, United Kingdom",
    eligibilityNote: "Citizens of any country outside the UK applying for a full-time master's or PhD at Cambridge. Funding deadlines are 8 December 2026 or 6 January 2027 depending on the course; the round for US citizens living in the US closed on 14 October 2026.",
    levels: ["MASTERS", "DOCTORAL"], fields: ["ANY"], languages: ["en"],
    closes: "2026-12-08", timezone: "Europe/London",
  },
  {
    key: "chevening", title: "Chevening Scholarships", organiserName: "UK Government (FCDO)",
    organiserUrl: "https://www.chevening.org/", officialUrl: "https://www.chevening.org/scholarships/", sourceUrl: "https://www.chevening.org/scholarships/application-timeline/",
    area: "scholarships", areas: ["mobility"], subtype: "Master's scholarship",
    summary: "The UK government's flagship scholarship for one-year master's study in the United Kingdom, for people with leadership potential from eligible countries and territories.",
    howToApply: `Apply online during the application window with three eligible UK course choices. Shortlisted applicants are interviewed at a British embassy or high commission. ${NEXT_ROUND}`,
    funding: "FULLY_FUNDED", coverage: ["TUITION", "LIVING", "TRAVEL"], fundingNote: "Covers tuition, a monthly living allowance and travel to and from the UK, as set out by Chevening.", hasFee: false,
    selection: "COMPETITIVE", format: "IN_PERSON", location: "United Kingdom",
    eligibilityNote: "Citizens of Chevening-eligible countries and territories who finished their undergraduate degree at least two years before the deadline and have relevant work experience. Check the official country list.",
    levels: ["MASTERS", "EARLY_CAREER"], fields: ["ANY"], languages: ["en"],
    opens: "2026-08-04T12:00", closes: "2026-10-06T12:00", timezone: "Europe/London",
  },
  {
    key: "commonwealth-uk", title: "Commonwealth Master's Scholarships", organiserName: "Commonwealth Scholarship Commission in the UK",
    organiserUrl: "https://cscuk.fcdo.gov.uk/", officialUrl: "https://cscuk.fcdo.gov.uk/scholarships/commonwealth-masters-scholarship/",
    area: "scholarships", areas: ["mobility"], subtype: "Master's scholarship",
    summary: "Master's study in the United Kingdom for candidates from eligible Commonwealth countries whose study will help their home country's development.",
    howToApply: `Apply through a national nominating agency in your country, which may set an earlier deadline, and through the Commission's online system. ${NEXT_ROUND}`,
    funding: "FULLY_FUNDED", coverage: ["TUITION", "LIVING", "TRAVEL"], hasFee: false,
    selection: "COMPETITIVE", format: "IN_PERSON", location: "United Kingdom",
    eligibilityNote: "Citizens of eligible low- and middle-income Commonwealth countries. Check the official list of eligible countries and your nominating agency's rules.",
    levels: ["MASTERS"], fields: ["ANY"], languages: ["en"],
    closes: "2026-10-20T16:00", timezone: "Europe/London",
  },
  {
    key: "stipendium-hungaricum", title: "Stipendium Hungaricum Scholarship", organiserName: "Government of Hungary (Tempus Public Foundation)",
    organiserUrl: "https://stipendiumhungaricum.hu/", officialUrl: "https://stipendiumhungaricum.hu/",
    area: "scholarships", areas: ["mobility"], subtype: "Degree scholarship",
    summary: "The Hungarian government's scholarship for international students to take a full bachelor's, master's, one-tier master's or doctoral degree at a Hungarian university.",
    howToApply: `Apply online through the official application system, and also to your country's sending partner, which nominates candidates. ${NEXT_ROUND}`,
    funding: "FULLY_FUNDED", coverage: ["TUITION", "LIVING", "INSURANCE"], fundingNote: "Tuition-free study plus a monthly stipend, housing support and medical insurance, as set out by the programme.", hasFee: false,
    selection: "COMPETITIVE", format: "IN_PERSON", location: "Hungary",
    eligibilityNote: "Citizens of the programme's partner countries. Each sending partner sets its own extra rules.",
    levels: ["UNDERGRADUATE", "MASTERS", "DOCTORAL"], fields: ["ANY"], languages: ["en"],
    closes: "2026-01-15T14:00", timezone: "Europe/Budapest",
  },
  {
    key: "fulbright-foreign", title: "Fulbright Foreign Student Program", organiserName: "US Department of State",
    organiserUrl: "https://foreign.fulbrightonline.org/", officialUrl: "https://foreign.fulbrightonline.org/",
    area: "scholarships", areas: ["mobility", "research"], subtype: "Graduate scholarship",
    summary: "Graduate study and research in the United States for students and young professionals from around 160 countries. Run in each country by a Fulbright Commission or US Embassy.",
    howToApply: "Find your country on the official site and apply to your local Fulbright Commission or US Embassy. Each country sets its own deadline, rules and funding.",
    funding: "NOT_STATED", fundingNote: "Funding varies by country and award.", hasFee: null,
    selection: "COMPETITIVE", format: "IN_PERSON", location: "United States",
    eligibilityNote: "Non-US citizens. Deadlines and eligibility differ by country.",
    levels: ["MASTERS", "DOCTORAL", "EARLY_CAREER"], fields: ["ANY"], languages: ["en"],
  },
  {
    key: "erasmus-mundus", title: "Erasmus Mundus Joint Masters", organiserName: "European Union (Erasmus+)",
    organiserUrl: "https://erasmus-plus.ec.europa.eu/", officialUrl: "https://www.eacea.ec.europa.eu/scholarships/erasmus-mundus-catalogue_en",
    area: "scholarships", areas: ["mobility"], subtype: "Joint master's degree",
    summary: "Joint master's degrees taught by groups of universities in two or more countries, with EU-funded scholarships for the highest-ranked applicants worldwide.",
    howToApply: "Browse the official catalogue of programmes and apply directly to the programme you choose. Each programme sets its own deadline, often between October and January.",
    funding: "PARTIALLY_FUNDED", coverage: ["TUITION", "LIVING", "TRAVEL", "INSURANCE"], fundingNote: "EU scholarships cover participation costs and a monthly allowance for selected students; others may pay fees.", hasFee: null,
    selection: "COMPETITIVE", format: "IN_PERSON", location: "Europe and partner countries",
    eligibleCountries: ["WORLDWIDE"], eligibilityNote: "Open to applicants from any country who hold a first degree. Each programme sets its own entry rules.",
    levels: ["MASTERS"], fields: ["ANY"], languages: ["en"],
  },
  {
    key: "daad", title: "DAAD scholarships for study and research in Germany", organiserName: "German Academic Exchange Service (DAAD)",
    organiserUrl: "https://www.daad.de/en/", officialUrl: "https://www2.daad.de/deutschland/stipendium/datenbank/en/21148-scholarship-database/",
    area: "scholarships", areas: ["research", "mobility"], subtype: "Scholarship database",
    summary: "The official database of DAAD and partner funding for international students, graduates and researchers who want to study or do research in Germany.",
    howToApply: "Search the database by your country, level and subject, then follow the instructions and deadline on each programme's page.",
    funding: "NOT_STATED", fundingNote: "Coverage depends on the programme.", hasFee: false,
    selection: "COMPETITIVE", format: "IN_PERSON", location: "Germany",
    eligibleCountries: ["WORLDWIDE"], eligibilityNote: "Programmes for many countries; each lists its own rules and deadline.",
    levels: ["UNDERGRADUATE", "MASTERS", "DOCTORAL", "POSTDOCTORAL"], fields: ["ANY"], languages: ["en", "de"],
  },

  // ── Research funding ──────────────────────────────────────────────────────
  {
    key: "msca-pf", title: "MSCA Postdoctoral Fellowships", organiserName: "European Commission",
    organiserUrl: "https://marie-sklodowska-curie-actions.ec.europa.eu/", officialUrl: "https://marie-sklodowska-curie-actions.ec.europa.eu/actions/postdoctoral-fellowships",
    sourceUrl: "https://marie-sklodowska-curie-actions.ec.europa.eu/calls/msca-postdoctoral-fellowships-2026",
    area: "research", areas: ["mobility"], subtype: "Postdoctoral fellowship",
    summary: "Salaried research fellowships for researchers with a PhD who move to another country to work on their own project with a host organisation in Europe or beyond.",
    howToApply: `Write a proposal with your chosen supervisor and host organisation and submit it on the EU Funding & Tenders Portal. ${NEXT_ROUND}`,
    funding: "PAID", coverage: ["SALARY", "RESEARCH_COSTS"], fundingNote: "A salary-style living allowance plus mobility and research contributions, as set out by the EU.", hasFee: false,
    selection: "COMPETITIVE", format: "IN_PERSON",
    eligibleCountries: ["WORLDWIDE"], eligibilityNote: "Researchers of any nationality with a PhD and up to eight years' experience after it, who meet the call's mobility rule.",
    levels: ["POSTDOCTORAL"], fields: ["ANY"], languages: ["en"],
    opens: "2026-04-09", closes: "2026-09-09T17:00", timezone: "Europe/Brussels",
  },
  {
    key: "erc-starting", title: "ERC Starting Grants", organiserName: "European Research Council",
    organiserUrl: "https://erc.europa.eu/", officialUrl: "https://erc.europa.eu/apply-grant/starting-grant",
    area: "research", subtype: "Research grant",
    summary: "Funding for talented early-career researchers to build their own team and pursue frontier research at a host institution in Europe.",
    howToApply: `Submit a proposal with a host institution in an EU member state or associated country through the EU Funding & Tenders Portal. ${NEXT_ROUND}`,
    funding: "PAID", coverage: ["SALARY", "RESEARCH_COSTS"], fundingNote: "Up to €1.5 million for up to five years in the 2027 call.", hasFee: false,
    selection: "COMPETITIVE", format: "IN_PERSON",
    eligibleCountries: ["WORLDWIDE"], eligibilityNote: "Researchers of any nationality, in the 2027 call up to ten years after their PhD, who will be based in Europe for the project.",
    levels: ["POSTDOCTORAL", "EARLY_CAREER"], fields: ["ANY"], languages: ["en"],
    opens: "2026-07-22", closes: "2026-10-14T17:00", timezone: "Europe/Brussels",
  },
  {
    key: "grants-gov", title: "Grants.gov federal funding opportunities", organiserName: "US federal grant-making agencies",
    organiserUrl: "https://www.grants.gov/", officialUrl: "https://www.grants.gov/search-grants",
    area: "research", areas: ["social-impact"], subtype: "Grant search",
    summary: "The official US government search for federal grant calls from all agencies, from research to community projects. Free to search and apply.",
    howToApply: "Search for a call, read its notice, and apply through Grants.gov. Organisations must register first, which can take several weeks.",
    funding: "NOT_STATED", fundingNote: "Amounts are set in each call.", hasFee: false,
    selection: "COMPETITIVE", format: "VIRTUAL",
    eligibleCountries: ["US"], eligibilityNote: "Most calls are for US-registered organisations; some accept others. Each call sets its own deadline.",
    levels: ["ORGANISATION"], fields: ["ANY"], languages: ["en"],
  },

  // ── Careers, mentorship, inclusion, entrepreneurship ─────────────────────
  {
    key: "eu-blue-book", title: "European Commission Blue Book traineeship (October 2027)", organiserName: "European Commission",
    organiserUrl: "https://traineeships.ec.europa.eu/", officialUrl: "https://traineeships.ec.europa.eu/", sourceUrl: "https://traineeships.ec.europa.eu/calendar-sessions_en",
    area: "careers", areas: ["professional", "mobility"], subtype: "Paid traineeship",
    summary: "Five-month paid traineeships at the European Commission and other EU bodies for recent graduates, working on real policy and administrative tasks.",
    howToApply: "Register and apply online during the application window. Those who pass the eligibility check join a pool (the Virtual Blue Book) from which EU services pick trainees.",
    funding: "PAID", coverage: ["STIPEND"], fundingNote: "A monthly grant, as set out in the official rules.", hasFee: false,
    selection: "COMPETITIVE", format: "IN_PERSON", location: "Brussels, Luxembourg and other EU locations",
    eligibleCountries: ["WORLDWIDE"], eligibilityNote: "Graduates with at least a bachelor's degree, from EU and non-EU countries. Strong English, French or German is required; see the official rules for language and nationality quotas.",
    levels: ["UNDERGRADUATE", "EARLY_CAREER"], fields: ["ANY"], languages: ["en", "fr", "de"],
    opens: "2027-02-15T10:00", closes: "2027-03-12T10:00", timezone: "Europe/Brussels", starts: "2027-10-01", ends: "2028-02-29",
  },
  {
    key: "un-careers", title: "United Nations Careers", organiserName: "United Nations Secretariat",
    organiserUrl: "https://careers.un.org/", officialUrl: "https://careers.un.org/",
    area: "careers", areas: ["social-impact"], subtype: "Jobs and internships",
    summary: "The official portal for jobs, internships and the Young Professionals Programme at the UN Secretariat around the world.",
    howToApply: "Create a profile on the portal and apply to each opening before its own closing date. The UN never charges a fee at any stage of recruitment.",
    funding: "NOT_STATED", hasFee: false,
    selection: "COMPETITIVE", format: "HYBRID",
    eligibleCountries: ["WORLDWIDE"], eligibilityNote: "Each opening lists its own requirements.",
    levels: ["UNDERGRADUATE", "MASTERS", "EARLY_CAREER", "PROFESSIONAL"], fields: ["ANY"], languages: ["en", "fr"],
    rolling: true,
  },
  {
    key: "gsoc", title: "Google Summer of Code", organiserName: "Google",
    organiserUrl: "https://summerofcode.withgoogle.com/", officialUrl: "https://summerofcode.withgoogle.com/", sourceUrl: "https://developers.google.com/open-source/gsoc/timeline",
    area: "mentorship", areas: ["careers", "digital"], subtype: "Mentored open-source programme",
    summary: "A global programme where new contributors spend a few months on an open-source software project with guidance from mentors at the project.",
    howToApply: `Pick a participating organisation, talk to its mentors about a project idea, and submit a proposal during the contributor application period. ${NEXT_ROUND}`,
    funding: "PAID", coverage: ["STIPEND"], fundingNote: "Contributors receive a stipend that depends on project size and country.", hasFee: false,
    selection: "COMPETITIVE", format: "VIRTUAL",
    eligibleCountries: ["WORLDWIDE"], eligibilityNote: "People aged 18 or over who are new to open source, including students. A few countries are excluded by law.",
    levels: ["UNDERGRADUATE", "MASTERS", "EARLY_CAREER"], fields: ["computer science"], languages: ["en"],
    closes: "2026-03-31T18:00", timezone: "UTC",
  },
  {
    key: "outreachy", title: "Outreachy internships", organiserName: "Outreachy (Software Freedom Conservancy)",
    organiserUrl: "https://www.outreachy.org/", officialUrl: "https://www.outreachy.org/",
    area: "inclusion", areas: ["mentorship", "digital"], subtype: "Paid remote internship",
    summary: "Paid, remote three-month internships in open source and open science for people who face under-representation, discrimination or systemic bias in the tech industry where they live.",
    howToApply: `Send an initial application during the short application window; accepted applicants then make contributions to a project before the final selection. Outreachy runs two cohorts a year. ${NEXT_ROUND}`,
    funding: "PAID", coverage: ["STIPEND"], fundingNote: "A stipend for the three-month internship, as set out by Outreachy.", hasFee: false,
    selection: "COMPETITIVE", format: "VIRTUAL",
    eligibleCountries: ["WORLDWIDE"], eligibilityNote: "Open worldwide to people who meet Outreachy's eligibility rules, including being available full time during the internship.",
    levels: ["UNDERGRADUATE", "EARLY_CAREER", "PROFESSIONAL"], fields: ["computer science"], languages: ["en"],
    opens: "2026-08-24T16:00", closes: "2026-08-31T16:00", timezone: "UTC",
  },
  {
    key: "hult-prize", title: "Hult Prize", organiserName: "Hult Prize Foundation",
    organiserUrl: "https://www.hultprize.org/", officialUrl: "https://www.hultprize.org/register",
    area: "entrepreneurship", areas: ["awards", "social-impact"], subtype: "Start-up competition",
    summary: "A global competition for university student teams building start-ups that tackle social and environmental problems, with rounds on campuses before a global final.",
    howToApply: "Form a team of students, register through the official site or your campus Hult Prize event, and submit your venture. Campus rounds may close earlier than the global deadline.",
    funding: "NOT_STATED", fundingNote: "Recent global finals have awarded US$1 million in start-up funding to the winning team.", hasFee: null,
    selection: "COMPETITIVE", format: "HYBRID",
    eligibleCountries: ["WORLDWIDE"], eligibilityNote: "Teams of university students; every member must be at least 18 by the deadline.",
    levels: ["UNDERGRADUATE", "MASTERS"], fields: ["ANY"], languages: ["en"],
    closes: "2027-02-28T23:59", timezone: "Europe/London",
  },

  // ── Awards ────────────────────────────────────────────────────────────────
  {
    key: "commonwealth-short-story", title: "Commonwealth Short Story Prize", organiserName: "Commonwealth Foundation",
    organiserUrl: "https://commonwealthfoundation.com/", officialUrl: "https://commonwealthfoundation.com/short-story-prize/",
    area: "awards", subtype: "Writing prize",
    summary: "An annual prize for the best piece of unpublished short fiction in English by citizens of Commonwealth countries, with regional winners and an overall winner. Translated entries are accepted.",
    howToApply: "Submit one unpublished story online while entries are open. The organiser has postponed the 2027 prize and says entries will open in January 2027. The dates shown are from the 2026 prize.",
    funding: "NOT_STATED", fundingNote: "Cash prizes for regional winners and a larger prize for the overall winner.", hasFee: false,
    selection: "COMPETITIVE", format: "VIRTUAL",
    eligibilityNote: "Citizens of Commonwealth countries aged 18 or over.",
    levels: ["ANY"], fields: ["creative writing"], languages: ["en"],
    closes: "2025-11-01T23:00", timezone: "Europe/London",
  },

  // ── Free learning ─────────────────────────────────────────────────────────
  {
    key: "openlearn", title: "OpenLearn free courses", organiserName: "The Open University",
    organiserUrl: "https://www.open.ac.uk/", officialUrl: "https://www.open.edu/openlearn/",
    area: "free-learning", subtype: "Free online courses",
    summary: "Hundreds of free short online courses from the Open University across many subjects, many with a free statement of participation on completion.",
    howToApply: "Choose a course and start straight away. Sign in with a free account to track progress and get a statement of participation.",
    funding: "FREE_ACCESS", hasFee: false, selection: "OPEN_ENROLMENT", format: "VIRTUAL",
    eligibleCountries: ["WORLDWIDE"], levels: ["ANY"], fields: ["ANY"], languages: ["en"], rolling: true,
  },
  {
    key: "mit-ocw", title: "MIT OpenCourseWare", organiserName: "Massachusetts Institute of Technology",
    organiserUrl: "https://www.mit.edu/", officialUrl: "https://ocw.mit.edu/",
    area: "free-learning", areas: ["open-knowledge"], subtype: "Open course materials",
    summary: "Lecture notes, videos, problem sets and exams from thousands of MIT courses, free to use and share under a Creative Commons licence. No sign-up needed.",
    howToApply: "Open the site and pick a course. There is no enrolment and no certificate.",
    funding: "FREE_ACCESS", hasFee: false, selection: "OPEN_ENROLMENT", format: "VIRTUAL",
    eligibleCountries: ["WORLDWIDE"], levels: ["ANY"], fields: ["ANY"], languages: ["en"], rolling: true,
  },
  {
    key: "openstax", title: "OpenStax free textbooks", organiserName: "OpenStax, Rice University",
    organiserUrl: "https://www.rice.edu/", officialUrl: "https://openstax.org/",
    area: "free-learning", areas: ["open-knowledge"], subtype: "Open textbooks",
    summary: "Peer-reviewed, openly licensed textbooks for college and school courses, free to read online or download as PDF.",
    howToApply: "Pick a subject and read online or download. No account needed for students.",
    funding: "FREE_ACCESS", hasFee: false, selection: "OPEN_ENROLMENT", format: "VIRTUAL",
    eligibleCountries: ["WORLDWIDE"], levels: ["SECONDARY", "UNDERGRADUATE", "EDUCATOR"], fields: ["ANY"], languages: ["en"], rolling: true,
  },
  {
    key: "khan-academy", title: "Khan Academy", organiserName: "Khan Academy (non-profit)",
    organiserUrl: "https://www.khanacademy.org/", officialUrl: "https://www.khanacademy.org/",
    area: "free-learning", subtype: "Free online lessons",
    summary: "Free lessons and practice in maths, science, computing, economics and more, from early school level to early university, in many languages.",
    howToApply: "Start any course online. A free account saves your progress.",
    funding: "FREE_ACCESS", hasFee: false, selection: "OPEN_ENROLMENT", format: "VIRTUAL",
    eligibleCountries: ["WORLDWIDE"], levels: ["SECONDARY", "UNDERGRADUATE", "EDUCATOR"], fields: ["ANY"], languages: ["en", "es", "fr", "pt"], rolling: true,
  },
  {
    key: "elements-of-ai", title: "Elements of AI", organiserName: "University of Helsinki and MinnaLearn",
    organiserUrl: "https://www.helsinki.fi/en", officialUrl: "https://www.elementsofai.com/",
    area: "free-learning", areas: ["digital"], subtype: "Free online course",
    summary: "A free introductory online course on what artificial intelligence is and how it affects us, written for people without a technical background and available in many languages.",
    howToApply: "Sign up for free on the course site and work through it at your own pace.",
    funding: "FREE_ACCESS", hasFee: false, selection: "OPEN_ENROLMENT", format: "VIRTUAL",
    eligibleCountries: ["WORLDWIDE"], levels: ["ANY"], fields: ["artificial intelligence"], languages: ["en"], rolling: true,
  },

  // ── Digital skills ───────────────────────────────────────────────────────
  {
    key: "cs50", title: "CS50: Introduction to Computer Science", organiserName: "Harvard University",
    organiserUrl: "https://www.harvard.edu/", officialUrl: "https://cs50.harvard.edu/x/",
    area: "digital", areas: ["free-learning"], subtype: "Free online course",
    summary: "Harvard's introduction to computer science and programming, free online for anyone, with lectures, problem sets and a free certificate for those who complete it through the course's own site.",
    howToApply: "Start the course on the official site. Work at your own pace.",
    funding: "FREE_ACCESS", hasFee: false, selection: "OPEN_ENROLMENT", format: "VIRTUAL",
    eligibleCountries: ["WORLDWIDE"], levels: ["ANY"], fields: ["computer science"], languages: ["en"], rolling: true,
  },
  {
    key: "freecodecamp", title: "freeCodeCamp", organiserName: "freeCodeCamp (non-profit)",
    organiserUrl: "https://www.freecodecamp.org/", officialUrl: "https://www.freecodecamp.org/learn/",
    area: "digital", areas: ["free-learning", "careers"], subtype: "Free coding curriculum",
    summary: "A free, self-paced curriculum in web development, data and programming with hands-on projects and free certifications.",
    howToApply: "Create a free account and start the curriculum.",
    funding: "FREE_ACCESS", hasFee: false, selection: "OPEN_ENROLMENT", format: "VIRTUAL",
    eligibleCountries: ["WORLDWIDE"], levels: ["ANY"], fields: ["computer science"], languages: ["en"], rolling: true,
  },

  // ── Professional development ─────────────────────────────────────────────
  {
    key: "openwho", title: "OpenWHO free health courses", organiserName: "World Health Organization",
    organiserUrl: "https://www.who.int/", officialUrl: "https://openwho.org/",
    area: "professional", areas: ["free-learning"], subtype: "Free online courses",
    summary: "WHO's free learning platform with short courses on health emergencies, disease outbreaks and public health, in many languages, with certificates.",
    howToApply: "Create a free account and enrol in any course.",
    funding: "FREE_ACCESS", hasFee: false, selection: "OPEN_ENROLMENT", format: "VIRTUAL",
    eligibleCountries: ["WORLDWIDE"], levels: ["PROFESSIONAL", "ANY"], fields: ["public health"], languages: ["en", "fr", "es", "ar", "zh", "ru"], rolling: true,
  },
  {
    key: "uncc-elearn", title: "UN CC:e-Learn climate change courses", organiserName: "UN Climate Change Learning Partnership (UNITAR)",
    organiserUrl: "https://unitar.org/", officialUrl: "https://unccelearn.org/",
    area: "professional", areas: ["free-learning", "social-impact"], subtype: "Free online courses",
    summary: "Free self-paced courses on climate change science, policy and action from a partnership of UN agencies, with certificates of completion.",
    howToApply: "Register for free on the platform and start any course.",
    funding: "FREE_ACCESS", hasFee: false, selection: "OPEN_ENROLMENT", format: "VIRTUAL",
    eligibleCountries: ["WORLDWIDE"], levels: ["ANY"], fields: ["climate"], languages: ["en", "fr", "es"], rolling: true,
  },

  // ── Open knowledge ───────────────────────────────────────────────────────
  {
    key: "arxiv", title: "arXiv open preprint server", organiserName: "arXiv, Cornell University",
    organiserUrl: "https://www.cornell.edu/", officialUrl: "https://arxiv.org/",
    area: "open-knowledge", areas: ["research"], subtype: "Preprint server",
    summary: "Free open access to over two million research papers in physics, mathematics, computer science and related fields, and a free place for researchers to share their own.",
    howToApply: "Read freely. To submit, register for a free account; first-time authors in some subjects need an endorsement.",
    funding: "FREE_ACCESS", hasFee: false, selection: "OPEN_ENROLMENT", format: "VIRTUAL",
    eligibleCountries: ["WORLDWIDE"], levels: ["ANY"], fields: ["physics", "mathematics", "computer science"], languages: ["en"], rolling: true,
  },
  {
    key: "zenodo", title: "Zenodo open repository", organiserName: "CERN and OpenAIRE",
    organiserUrl: "https://home.cern/", officialUrl: "https://zenodo.org/",
    area: "open-knowledge", areas: ["research"], subtype: "Research repository",
    summary: "A free repository where anyone can publish and find research papers, data, software and more, each with a permanent DOI.",
    howToApply: "Sign up for free and upload. Searching and downloading needs no account.",
    funding: "FREE_ACCESS", hasFee: false, selection: "OPEN_ENROLMENT", format: "VIRTUAL",
    eligibleCountries: ["WORLDWIDE"], levels: ["ANY"], fields: ["ANY"], languages: ["en"], rolling: true,
  },
  {
    key: "doaj", title: "Directory of Open Access Journals (DOAJ)", organiserName: "DOAJ (Infrastructure Services for Open Access)",
    organiserUrl: "https://doaj.org/", officialUrl: "https://doaj.org/",
    area: "open-knowledge", areas: ["research"], subtype: "Journal index",
    summary: "A community-curated index of quality, peer-reviewed open access journals and their articles, free to search. Journals can apply to be listed at no cost.",
    howToApply: "Search freely. Journal editors can apply for inclusion through the site.",
    funding: "FREE_ACCESS", hasFee: false, selection: "OPEN_ENROLMENT", format: "VIRTUAL",
    eligibleCountries: ["WORLDWIDE"], levels: ["ANY"], fields: ["ANY"], languages: ["en"], rolling: true,
  },
  {
    key: "doab", title: "Directory of Open Access Books (DOAB)", organiserName: "DOAB Foundation (OAPEN)",
    organiserUrl: "https://www.oapen.org/", officialUrl: "https://www.doabooks.org/",
    area: "open-knowledge", areas: ["free-learning"], subtype: "Book index",
    summary: "An index of tens of thousands of peer-reviewed academic books that are free to read and download, from hundreds of publishers.",
    howToApply: "Search and read freely. No account needed.",
    funding: "FREE_ACCESS", hasFee: false, selection: "OPEN_ENROLMENT", format: "VIRTUAL",
    eligibleCountries: ["WORLDWIDE"], levels: ["ANY"], fields: ["ANY"], languages: ["en"], rolling: true,
  },

  // ── Networks and mobility ────────────────────────────────────────────────
  {
    key: "orcid", title: "ORCID iD for researchers", organiserName: "ORCID (non-profit)",
    organiserUrl: "https://orcid.org/", officialUrl: "https://orcid.org/register",
    area: "networks", areas: ["research"], subtype: "Researcher identifier",
    summary: "A free, permanent identifier that links you to your research work and keeps your record correct across journals, funders and universities.",
    howToApply: "Register for free in a few minutes.",
    funding: "FREE_ACCESS", hasFee: false, selection: "OPEN_ENROLMENT", format: "VIRTUAL",
    eligibleCountries: ["WORLDWIDE"], levels: ["ANY"], fields: ["ANY"], languages: ["en"], rolling: true,
  },
  {
    key: "euraxess", title: "EURAXESS researcher jobs and funding", organiserName: "European Commission",
    organiserUrl: "https://euraxess.ec.europa.eu/", officialUrl: "https://euraxess.ec.europa.eu/",
    area: "mobility", areas: ["networks", "careers"], subtype: "Researcher portal",
    summary: "The EU's free portal for researchers who want to work in Europe: research jobs, funding offers, hosting offers and practical help with moving, from a network of centres in over 40 countries.",
    howToApply: "Search jobs and funding on the portal and apply to each offer directly. Creating a profile is free.",
    funding: "FREE_ACCESS", hasFee: false, selection: "OPEN_ENROLMENT", format: "VIRTUAL",
    eligibleCountries: ["WORLDWIDE"], levels: ["DOCTORAL", "POSTDOCTORAL", "EARLY_CAREER", "PROFESSIONAL"], fields: ["ANY"], languages: ["en"], rolling: true,
  },

  // ── Social impact ────────────────────────────────────────────────────────
  {
    key: "unv-online", title: "UN Volunteers online volunteering", organiserName: "United Nations Volunteers (UNV)",
    organiserUrl: "https://www.unv.org/", officialUrl: "https://app.unv.org/",
    area: "social-impact", areas: ["professional"], subtype: "Online volunteering",
    summary: "Volunteer online, from anywhere, for UN agencies, governments and non-profits working on sustainable development.",
    howToApply: "Create a free profile on the UNV platform and apply to online assignments.",
    funding: "FREE_ACCESS", hasFee: false, selection: "COMPETITIVE", format: "VIRTUAL",
    eligibleCountries: ["WORLDWIDE"], eligibilityNote: "Usually aged 18 or over; each assignment lists its own skills.",
    levels: ["ANY"], fields: ["ANY"], languages: ["en", "fr", "es"], rolling: true,
  },
  {
    key: "zooniverse", title: "Zooniverse citizen science", organiserName: "Zooniverse (University of Oxford and Adler Planetarium)",
    organiserUrl: "https://www.zooniverse.org/", officialUrl: "https://www.zooniverse.org/projects",
    area: "social-impact", areas: ["research"], subtype: "Citizen science",
    summary: "Help real research teams by classifying images, transcribing records and more, in projects from astronomy to history. No experience needed.",
    howToApply: "Pick a project and start straight away. A free account lets you track your contributions.",
    funding: "FREE_ACCESS", hasFee: false, selection: "OPEN_ENROLMENT", format: "VIRTUAL",
    eligibleCountries: ["WORLDWIDE"], levels: ["ANY"], fields: ["ANY"], languages: ["en"], rolling: true,
  },

  // ── Events ───────────────────────────────────────────────────────────────
  {
    key: "gresham-lectures", title: "Gresham College free public lectures", organiserName: "Gresham College",
    organiserUrl: "https://www.gresham.ac.uk/", officialUrl: "https://www.gresham.ac.uk/whats-on",
    area: "events", areas: ["free-learning"], subtype: "Public lecture series",
    summary: "Free public lectures by leading experts, held in London and streamed online, with recordings of hundreds of past lectures to watch any time.",
    howToApply: "Book a free place for an upcoming lecture on the official site, or watch online and on demand.",
    funding: "FREE_ACCESS", hasFee: false, selection: "OPEN_ENROLMENT", format: "HYBRID", location: "London, United Kingdom, and online",
    eligibleCountries: ["WORLDWIDE"], levels: ["ANY"], fields: ["ANY"], languages: ["en"], rolling: true,
  },
];

/** Every catalogue entry: the dated core above plus the wider list in knowledge-directory-catalogue-more.ts. */
export const CATALOGUE: readonly CatalogueEntry[] = [...CORE_CATALOGUE, ...MORE_CATALOGUE, ...GLOBAL_CATALOGUE, ...CURATED_CATALOGUE, ...COURSE_CATALOGUE];

function toUtc(local: string | undefined, tz: string | null, endOfDay: boolean): Date | null {
  if (!local) return null;
  if (local.includes("T")) return zonedToUtc(local, tz);
  return endOfDay ? deadlineToUtc(local, tz) : zonedToUtc(`${local}T00:00`, tz);
}

/** The database fields a catalogue entry sets. Pure, so it can be tested and compared. */
export function catalogueRecord(e: CatalogueEntry) {
  const tz = e.timezone ?? null;
  return {
    title: e.title,
    summary: e.summary,
    howToApply: e.howToApply ?? null,
    area: e.area,
    areas: e.areas ?? [],
    subtype: e.subtype ?? null,
    funding: e.funding,
    selection: e.selection,
    format: e.format,
    coverage: e.coverage ?? [],
    fundingNote: e.fundingNote ?? null,
    hasFee: e.hasFee ?? null,
    feeNote: e.feeNote ?? null,
    organiserName: e.organiserName,
    organiserUrl: e.organiserUrl ?? null,
    officialUrl: e.officialUrl,
    sourceUrl: e.sourceUrl ?? null,
    eligibleCountries: e.eligibleCountries ?? [],
    eligibilityNote: e.eligibilityNote ?? null,
    levels: e.levels ?? [],
    fields: e.fields ?? [],
    languages: e.languages ?? [],
    location: e.location ?? null,
    opensAt: toUtc(e.opens, tz, false),
    closesAt: toUtc(e.closes, tz, true),
    rolling: e.rolling ?? false,
    timezone: tz,
    startsAt: toUtc(e.starts, tz, false),
    endsAt: toUtc(e.ends, tz, true),
  };
}
export type CatalogueRecord = ReturnType<typeof catalogueRecord>;

/** True when a stored listing already matches the catalogue entry (so nothing is rewritten). */
export function sameAsCatalogue(stored: Record<string, unknown>, rec: CatalogueRecord): boolean {
  for (const [k, v] of Object.entries(rec)) {
    const cur = stored[k];
    if (v instanceof Date || cur instanceof Date) {
      if ((v instanceof Date ? v.getTime() : null) !== (cur instanceof Date ? cur.getTime() : null)) return false;
    } else if (JSON.stringify(v ?? null) !== JSON.stringify(cur ?? null)) return false;
  }
  return true;
}
