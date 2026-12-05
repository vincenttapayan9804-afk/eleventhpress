/**
 * Third part of the curated catalogue (added 2026-12-05):
 *  - free courses from Ivy League and other leading universities;
 *  - international organisations, laboratories, companies, NGOs and UN
 *    agencies, plus the remaining sources from the source register.
 *
 * Same rules as the rest of the catalogue: official pages only, our own
 * words, no dates unless the organiser published them. Course platforms
 * that are free to audit say so and say that certificates cost extra.
 */
import type { CatalogueEntry } from "@/lib/knowledge-directory-catalogue";

type Extra = Partial<Omit<CatalogueEntry, "key" | "title" | "organiserName" | "officialUrl" | "area" | "summary">>;

function free(key: string, title: string, organiserName: string, officialUrl: string, area: string, summary: string, extra: Extra = {}): CatalogueEntry {
  return {
    key, title, organiserName, officialUrl, area, summary,
    funding: "FREE_ACCESS", hasFee: false, selection: "OPEN_ENROLMENT", format: "VIRTUAL",
    eligibleCountries: ["WORLDWIDE"], levels: ["ANY"], fields: ["ANY"], languages: ["en"], rolling: true,
    ...extra,
  };
}

/** A job or vacancy portal that is always open; each post has its own dates. */
function jobs(key: string, title: string, organiserName: string, officialUrl: string, summary: string, extra: Extra = {}): CatalogueEntry {
  return free(key, title, organiserName, officialUrl, "careers", summary, {
    subtype: "International career", selection: "COMPETITIVE", funding: "NOT_STATED", format: "IN_PERSON",
    levels: ["UNDERGRADUATE", "MASTERS", "PROFESSIONAL"], howToApply: VACANCIES, ...extra,
  });
}

/** A selective programme whose dates are set each round. No dates are stored. */
function prog(key: string, title: string, organiserName: string, officialUrl: string, area: string, summary: string, extra: Extra = {}): CatalogueEntry {
  return {
    key, title, organiserName, officialUrl, area, summary,
    funding: "NOT_STATED", hasFee: null, selection: "COMPETITIVE", format: "IN_PERSON",
    fields: ["ANY"], languages: ["en"], howToApply: ANNUAL,
    ...extra,
  };
}

const ANNUAL = "Applications open once a year. Check the official page for the current round's dates and rules before you apply.";
const VACANCIES = "Each opening lists its own requirements and closing date. Apply through the official portal; genuine employers here never charge a fee to apply.";
const AUDIT = "Free to audit. A certificate, if you want one, costs extra.";

export const GLOBAL_CATALOGUE: readonly CatalogueEntry[] = [
  // ── Free courses: Ivy League and leading universities ────────────────────
  free("harvardx-edx", "HarvardX courses on edX", "Harvard University", "https://www.edx.org/school/harvardx", "free-learning",
    `Harvard's online courses on edX, from computer science and data science to public health, law and the humanities. ${AUDIT}`,
    { subtype: "Free online course", areas: ["professional"] }),
  free("mitx-edx", "MITx courses on edX", "Massachusetts Institute of Technology", "https://www.edx.org/school/mitx", "free-learning",
    `MIT's online courses on edX in engineering, science, economics and computing, taught by MIT faculty. ${AUDIT}`,
    { subtype: "Free online course", fields: ["science", "engineering"] }),
  free("mit-open-learning-library", "MIT Open Learning Library", "Massachusetts Institute of Technology", "https://openlearninglibrary.mit.edu/", "free-learning",
    "Free, self-paced MIT course materials with interactive exercises and no sign-up fee or certificate.",
    { subtype: "Free online course", fields: ["science", "engineering"] }),
  free("stanford-see", "Stanford Engineering Everywhere", "Stanford University", "https://see.stanford.edu/", "free-learning",
    "Complete Stanford engineering courses, including lecture videos, handouts and exams, free to anyone.",
    { subtype: "Free online course", fields: ["engineering", "computer science"] }),
  free("princeton-coursera", "Princeton University courses on Coursera", "Princeton University", "https://www.coursera.org/princeton", "free-learning",
    `Online courses from Princeton faculty in subjects such as algorithms, computer architecture and the social sciences. ${AUDIT}`,
    { subtype: "Free online course" }),
  free("yale-coursera", "Yale University courses on Coursera", "Yale University", "https://www.coursera.org/yale", "free-learning",
    `Online courses from Yale, including well-known courses on wellbeing, finance and law. ${AUDIT}`,
    { subtype: "Free online course" }),
  free("penn-coursera", "University of Pennsylvania courses on Coursera", "University of Pennsylvania", "https://www.coursera.org/penn", "free-learning",
    `Online courses from Penn, including Wharton business courses, health and engineering. ${AUDIT}`,
    { subtype: "Free online course", areas: ["professional"] }),
  free("columbiax-edx", "ColumbiaX courses on edX", "Columbia University", "https://www.edx.org/school/columbiax", "free-learning",
    `Columbia University's online courses on edX in areas such as artificial intelligence, business and sustainable development. ${AUDIT}`,
    { subtype: "Free online course" }),
  free("berkeleyx-edx", "UC BerkeleyX courses on edX", "University of California, Berkeley", "https://www.edx.org/school/uc-berkeleyx", "free-learning",
    `UC Berkeley's online courses on edX in data science, computing, business and wellbeing. ${AUDIT}`,
    { subtype: "Free online course" }),
  free("caltech-learning-from-data", "Learning from Data (Caltech)", "California Institute of Technology", "https://work.caltech.edu/telecourse", "free-learning",
    "A free introductory machine learning course from Caltech, with recorded lectures, slides and homework.",
    { subtype: "Free online course", areas: ["digital"], fields: ["artificial intelligence"] }),
  free("open-michigan", "Open.Michigan", "University of Michigan", "https://open.umich.edu/", "free-learning",
    "The University of Michigan's openly licensed course materials, lectures and learning resources.",
    { subtype: "Open courseware", areas: ["open-knowledge"] }),
  free("jhsph-ocw", "Johns Hopkins Bloomberg School of Public Health OpenCourseWare", "Johns Hopkins University", "https://ocw.jhsph.edu/", "free-learning",
    "Free public health course materials from Johns Hopkins, covering epidemiology, biostatistics and global health.",
    { subtype: "Open courseware", fields: ["public health"] }),
  free("notre-dame-ocw", "Notre Dame OpenCourseWare", "University of Notre Dame", "https://ocw.nd.edu/", "free-learning",
    "Free course materials from Notre Dame faculty in the humanities, sciences and theology.",
    { subtype: "Open courseware" }),
  free("uci-ocw", "UC Irvine OpenCourseWare", "University of California, Irvine", "https://ocw.uci.edu/", "free-learning",
    "Free lecture videos and course materials from UC Irvine across science, mathematics and the humanities.",
    { subtype: "Open courseware" }),
  free("oxford-podcasts", "Oxford University podcasts", "University of Oxford", "https://podcasts.ox.ac.uk/", "free-learning",
    "Thousands of free lectures, seminars and interviews from the University of Oxford, available to stream or download.",
    { subtype: "Free lectures", areas: ["events"] }),
  free("isaac-science", "Isaac Science", "University of Cambridge", "https://isaacscience.org/", "free-learning",
    "Free physics, chemistry, biology and maths problem-solving practice from the University of Cambridge, for school and early university students.",
    { subtype: "Free online course", levels: ["SECONDARY", "UNDERGRADUATE"], fields: ["science", "mathematics"] }),
  free("imperial-coursera", "Imperial College London courses on Coursera", "Imperial College London", "https://www.coursera.org/imperial", "free-learning",
    `Online courses from Imperial in mathematics for machine learning, public health and business. ${AUDIT}`,
    { subtype: "Free online course" }),
  free("eth-video-portal", "ETH Zurich video portal", "ETH Zurich", "https://video.ethz.ch/lectures.html", "free-learning",
    "Recorded lectures from ETH Zurich courses. Many are open to everyone, though some need an ETH login.",
    { subtype: "Free lectures", fields: ["science", "engineering"], languages: ["en", "de"] }),
  free("utokyo-ocw", "UTokyo OpenCourseWare", "University of Tokyo", "https://ocw.u-tokyo.ac.jp/en/", "free-learning",
    "Free lecture videos and course materials from the University of Tokyo, in Japanese and English.",
    { subtype: "Open courseware", languages: ["ja", "en"] }),
  free("kyoto-ocw", "Kyoto University OpenCourseWare", "Kyoto University", "https://ocw.kyoto-u.ac.jp/en/", "free-learning",
    "Free course materials and lecture videos from Kyoto University across many disciplines.",
    { subtype: "Open courseware", languages: ["ja", "en"] }),

  // ── International laboratories and research organisations ────────────────
  jobs("cern-careers", "CERN careers and student programmes", "CERN", "https://careers.cern/",
    "Jobs, fellowships, studentships and graduate programmes at the European Organization for Nuclear Research in Geneva.",
    { areas: ["research", "mobility"], levels: ["UNDERGRADUATE", "MASTERS", "DOCTORAL", "POSTDOCTORAL", "PROFESSIONAL"], location: "Geneva, Switzerland",
      fields: ["science", "engineering"], eligibilityNote: "Most programmes are for nationals of CERN member and associate member states; check each call." }),
  jobs("embl-jobs", "EMBL jobs, PhD and postdoc programmes", "European Molecular Biology Laboratory", "https://www.embl.org/jobs/",
    "Research, technical and administrative jobs, plus the EMBL International PhD Programme and postdoctoral fellowships.",
    { areas: ["research"], levels: ["MASTERS", "DOCTORAL", "POSTDOCTORAL", "PROFESSIONAL"], fields: ["biology"] }),
  jobs("esa-careers", "ESA careers and Young Graduate Trainees", "European Space Agency", "https://www.esa.int/About_Us/Careers_at_ESA",
    "Jobs, traineeships and the Young Graduate Trainee programme at the European Space Agency.",
    { areas: ["research"], fields: ["science", "engineering"], eligibilityNote: "Open mainly to nationals of ESA member and associate states." }),
  jobs("eso-jobs", "ESO jobs and studentships", "European Southern Observatory", "https://www.eso.org/public/jobs/",
    "Jobs, fellowships and studentships at the European Southern Observatory in Germany and Chile.",
    { areas: ["research"], levels: ["DOCTORAL", "POSTDOCTORAL", "PROFESSIONAL"], fields: ["science"] }),
  prog("iaea-msc-fellowship", "IAEA Marie Skłodowska-Curie Fellowship Programme", "International Atomic Energy Agency", "https://www.iaea.org/services/key-programmes/marie-sklodowska-curie-fellowship-programme", "scholarships",
    "Scholarships and internships for women studying for a master's degree in nuclear-related fields.",
    { areas: ["inclusion", "research"], subtype: "Master's scholarship", funding: "PARTIALLY_FUNDED", hasFee: false, eligibleCountries: ["WORLDWIDE"], levels: ["MASTERS"], fields: ["science", "engineering"] }),
  free("ictp-opportunities", "ICTP schools, workshops and programmes", "Abdus Salam International Centre for Theoretical Physics", "https://www.ictp.it/opportunities", "research",
    "Schools, workshops, diploma and fellowship programmes in physics and mathematics, many supporting scientists from developing countries.",
    { areas: ["events", "mobility"], subtype: "Research training", selection: "COMPETITIVE", format: "HYBRID", rolling: false, levels: ["MASTERS", "DOCTORAL", "POSTDOCTORAL"],
      fields: ["science", "mathematics"], howToApply: "Each activity has its own call and deadline on the official page." }),
  jobs("max-planck-careers", "Max Planck Society careers", "Max Planck Society", "https://www.mpg.de/career",
    "Doctoral, postdoctoral and research positions across the Max Planck Institutes in Germany.",
    { areas: ["research"], levels: ["DOCTORAL", "POSTDOCTORAL", "PROFESSIONAL"], fields: ["science"] }),
  jobs("riken-careers", "RIKEN careers", "RIKEN", "https://www.riken.jp/en/careers/",
    "Research and support positions, plus junior research associate programmes, at Japan's largest research institution.",
    { areas: ["research"], levels: ["DOCTORAL", "POSTDOCTORAL", "PROFESSIONAL"], fields: ["science"] }),
  prog("nasa-internships", "NASA internships", "NASA", "https://intern.nasa.gov/", "careers",
    "Paid internships at NASA centres for students in science, engineering, technology and other fields.",
    { areas: ["research"], subtype: "Internship", funding: "PARTIALLY_FUNDED", coverage: ["STIPEND"], hasFee: false, location: "United States", eligibleCountries: ["US"],
      eligibilityNote: "Most internships are for US citizens.", levels: ["SECONDARY", "UNDERGRADUATE", "MASTERS", "DOCTORAL"], fields: ["science", "engineering"],
      howToApply: "Apply through the NASA internship portal. Sessions run in spring, summer and autumn; check the portal for current deadlines." }),
  prog("doe-suli", "Science Undergraduate Laboratory Internships (SULI)", "US Department of Energy, Office of Science", "https://science.osti.gov/wdts/suli", "careers",
    "Paid research internships at US Department of Energy national laboratories for undergraduates and recent graduates.",
    { areas: ["research"], subtype: "Internship", funding: "PARTIALLY_FUNDED", coverage: ["STIPEND", "TRAVEL"], hasFee: false, location: "United States", eligibleCountries: ["US"],
      eligibilityNote: "US citizens and lawful permanent residents.", levels: ["UNDERGRADUATE"], fields: ["science", "engineering"] }),
  free("cgiar-careers", "CGIAR careers", "CGIAR", "https://www.cgiar.org/careers/", "careers",
    "Jobs, fellowships and internships at CGIAR research centres working on food, land and water systems.",
    { areas: ["research", "social-impact"], subtype: "International career", selection: "COMPETITIVE", funding: "NOT_STATED", format: "IN_PERSON", howToApply: VACANCIES,
      levels: ["MASTERS", "DOCTORAL", "PROFESSIONAL"], fields: ["science"] }),

  // ── United Nations and intergovernmental organisations ───────────────────
  jobs("unesco-careers", "UNESCO careers", "UNESCO", "https://careers.unesco.org/", "Jobs, consultancies and internships at UNESCO in education, science, culture and communication.", { languages: ["en", "fr"] }),
  jobs("fao-employment", "FAO employment", "Food and Agriculture Organization of the United Nations", "https://www.fao.org/employment/", "Jobs, internships, fellowships and volunteer roles at the UN's food and agriculture agency."),
  jobs("wfp-careers", "WFP careers", "World Food Programme", "https://www.wfp.org/careers", "Jobs and internships at the UN World Food Programme, in emergency response, logistics, nutrition and more.", { areas: ["social-impact"] }),
  jobs("unhcr-careers", "UNHCR careers", "UNHCR, the UN Refugee Agency", "https://www.unhcr.org/careers", "Jobs, internships and affiliate roles supporting refugees and displaced people worldwide.", { areas: ["social-impact"] }),
  jobs("ilo-jobs", "ILO jobs", "International Labour Organization", "https://jobs.ilo.org/", "Jobs and internships at the International Labour Organization, which works on decent work and labour rights."),
  jobs("iom-careers", "IOM careers", "International Organization for Migration", "https://www.iom.int/careers", "Jobs and internships at the UN Migration agency in offices around the world.", { areas: ["mobility"] }),
  jobs("unfpa-jobs", "UNFPA jobs", "United Nations Population Fund", "https://www.unfpa.org/jobs", "Jobs and internships at the UN sexual and reproductive health agency.", { areas: ["inclusion"] }),
  jobs("un-women-employment", "UN Women employment", "UN Women", "https://www.unwomen.org/en/about-us/employment", "Jobs, consultancies and internships at the UN entity for gender equality and the empowerment of women.", { areas: ["inclusion"] }),
  jobs("itu-jobs", "ITU jobs", "International Telecommunication Union", "https://jobs.itu.int/", "Jobs and internships at the UN agency for digital technologies.", { areas: ["digital"] }),
  jobs("wipo-jobs", "WIPO careers", "World Intellectual Property Organization", "https://www.wipo.int/jobs/en/", "Jobs, fellowships and internships at the UN agency for intellectual property."),
  jobs("wto-vacancies", "WTO vacancies and internships", "World Trade Organization", "https://www.wto.org/english/thewto_e/vacan_e/vacan_e.htm", "Jobs, internships and the Young Professionals Programme at the World Trade Organization in Geneva.", { location: "Geneva, Switzerland" }),
  jobs("afdb-careers", "African Development Bank careers", "African Development Bank Group", "https://www.afdb.org/en/about-us/careers", "Jobs, internships and the Young Professionals Program at the African Development Bank."),
  jobs("idb-careers", "Inter-American Development Bank careers", "Inter-American Development Bank", "https://www.iadb.org/en/careers", "Jobs, internships and consultancies at the Inter-American Development Bank.", { languages: ["en", "es"] }),
  jobs("ebrd-careers", "EBRD careers", "European Bank for Reconstruction and Development", "https://www.ebrd.com/careers.html", "Jobs, graduate and internship programmes at the European Bank for Reconstruction and Development."),
  jobs("global-fund-careers", "Global Fund careers", "The Global Fund", "https://www.theglobalfund.org/en/careers/", "Jobs and internships at the Global Fund to Fight AIDS, Tuberculosis and Malaria.", { areas: ["social-impact"], fields: ["public health"] }),
  jobs("gavi-careers", "Gavi careers", "Gavi, the Vaccine Alliance", "https://www.gavi.org/our-alliance/work-us", "Jobs and internships at Gavi, which helps vaccinate children in lower-income countries.", { areas: ["social-impact"], fields: ["public health"] }),

  // ── NGOs ─────────────────────────────────────────────────────────────────
  jobs("msf-work", "Work with Médecins Sans Frontières", "Médecins Sans Frontières (MSF)", "https://www.msf.org/work-msf", "Medical and non-medical roles in MSF's humanitarian projects and offices worldwide.", { areas: ["social-impact"], fields: ["health"] }),
  jobs("irc-careers", "International Rescue Committee careers", "International Rescue Committee", "https://www.rescue.org/careers", "Jobs and internships in humanitarian response, health, education and economic recovery.", { areas: ["social-impact"] }),
  jobs("oxfam-jobs", "Oxfam jobs", "Oxfam", "https://www.oxfam.org/en/jobs", "Jobs and volunteer roles with Oxfam's confederation of organisations fighting poverty and inequality.", { areas: ["social-impact"] }),
  jobs("save-the-children-careers", "Save the Children careers", "Save the Children International", "https://www.savethechildren.net/careers", "Jobs in child protection, education, health and humanitarian response.", { areas: ["social-impact"] }),

  // ── Companies: student and early-career programmes ───────────────────────
  jobs("google-students", "Google students and graduates", "Google", "https://www.google.com/about/careers/applications/students/", "Internships, apprenticeships and graduate roles at Google for students and recent graduates.",
    { subtype: "Internship", areas: ["digital"], levels: ["UNDERGRADUATE", "MASTERS", "DOCTORAL", "EARLY_CAREER"], fields: ["computer science"] }),
  jobs("microsoft-students", "Microsoft students and graduates", "Microsoft", "https://careers.microsoft.com/v2/global/en/students.html", "Internships and early-career roles at Microsoft in engineering, research and business.",
    { subtype: "Internship", areas: ["digital"], levels: ["UNDERGRADUATE", "MASTERS", "DOCTORAL", "EARLY_CAREER"], fields: ["computer science"] }),
  jobs("amazon-students", "Amazon student programmes", "Amazon", "https://www.amazon.jobs/en/teams/internships-for-students", "Internships and graduate roles at Amazon in software, operations and business.",
    { subtype: "Internship", levels: ["UNDERGRADUATE", "MASTERS", "EARLY_CAREER"] }),

  // ── Events from the source register ──────────────────────────────────────
  free("who-events", "WHO events", "World Health Organization", "https://www.who.int/news-room/events", "events",
    "Public events, webinars and global meetings from the World Health Organization, many streamed online for free.",
    { subtype: "Global event calendar", format: "HYBRID", fields: ["public health"] }),
  free("ieee-conferences", "IEEE conferences and events", "IEEE", "https://www.ieee.org/conferences/index.html", "events",
    "Search IEEE's calendar of engineering and technology conferences worldwide, with calls for papers.",
    { areas: ["research", "professional"], subtype: "Conference calendar", funding: "NOT_STATED", hasFee: true, feeNote: "Registration fees vary by conference.", format: "HYBRID", fields: ["engineering"] }),
  free("acm-conferences", "ACM conferences", "Association for Computing Machinery", "https://www.acm.org/conferences", "events",
    "ACM's calendar of computing and research conferences, with calls for participation and student support.",
    { areas: ["research", "professional"], subtype: "Conference calendar", funding: "NOT_STATED", hasFee: true, feeNote: "Registration fees vary by conference.", format: "HYBRID", fields: ["computer science"] }),
  free("ec-events", "European Commission events", "European Commission", "https://commission.europa.eu/events_en", "events",
    "Conferences, info days and workshops on EU research, policy and funding, many open to the public or streamed.",
    { areas: ["research"], subtype: "Global event calendar", format: "HYBRID" }),
  free("wef-events", "World Economic Forum events", "World Economic Forum", "https://www.weforum.org/events/", "events",
    "Global leadership and industry meetings. Attendance is mostly by invitation, but many sessions are streamed free online.",
    { subtype: "Global summit", format: "HYBRID", selection: "INVITATION" }),
  prog("startup-world-cup", "Startup World Cup", "Pegasus Tech Ventures", "https://www.startupworldcup.io/", "entrepreneurship",
    "A global startup competition with regional events and a grand final where startups pitch for investment.",
    { areas: ["awards"], subtype: "Startup competition", eligibleCountries: ["WORLDWIDE"], levels: ["PROFESSIONAL"],
      howToApply: "Apply to the regional event for your area. Each region sets its own dates." }),

  // ── Open knowledge from the source register ──────────────────────────────
  free("oer-commons", "OER Commons", "ISKME", "https://oercommons.org/", "open-knowledge",
    "A free library of open educational resources for teachers and learners, from lesson plans to full textbooks.",
    { areas: ["free-learning"], subtype: "Open educational resources", levels: ["ANY", "EDUCATOR"] }),
  free("europe-pmc", "Europe PMC", "EMBL-EBI", "https://europepmc.org/", "open-knowledge",
    "A free search engine for life sciences and biomedical literature, with millions of full-text open-access articles and preprints.",
    { areas: ["research"], subtype: "Open-access database", fields: ["biology", "health"] }),
];
