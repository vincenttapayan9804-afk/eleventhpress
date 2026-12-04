/**
 * Benchmark frameworks the Academy's flagship curriculum is designed against.
 *
 * Each Center lists its reference frameworks (src/lib/academy-courses.ts),
 * and each course highlights the ones it draws on most. These are
 * curriculum-design inputs: naming a framework does not imply endorsement,
 * certification or accreditation by the body that publishes it.
 */

export type FrameworkKind =
  | "Recommendation"
  | "Manual"
  | "Reporting guideline"
  | "Standard"
  | "Framework"
  | "Style guide"
  | "Principles"
  | "Legal instrument"
  | "Methodology"
  | "Reference literature";

export interface AcademyFramework {
  key: string;
  /** Full name. */
  name: string;
  /** Short label for chips. */
  short: string;
  /** Who publishes or maintains it. */
  issuer: string;
  kind: FrameworkKind;
  /** What it is, in one or two sentences. */
  description: string;
  /** Official page, where one is stable. */
  url?: string;
}

const F = (f: AcademyFramework) => f;

export const ACADEMY_FRAMEWORKS: Record<string, AcademyFramework> = Object.fromEntries(
  [
    /* ── Research & methodology ── */
    F({ key: "unesco-rssr", short: "UNESCO RSSR", name: "UNESCO Recommendation on Science and Scientific Researchers", issuer: "UNESCO", kind: "Recommendation", description: "The 2017 international standard setting out the rights, responsibilities and working conditions of scientific researchers, and the ethical principles of science as a public good.", url: "https://www.unesco.org/en/legal-affairs/recommendation-science-and-scientific-researchers" }),
    F({ key: "oecd-frascati", short: "OECD Frascati Manual", name: "OECD Frascati Manual", issuer: "OECD", kind: "Manual", description: "The internationally recognised methodology for defining, collecting and reporting statistics on research and experimental development (R&D).", url: "https://www.oecd.org/en/publications/frascati-manual-2015_9789264239012-en.html" }),
    F({ key: "prisma-2020", short: "PRISMA 2020", name: "PRISMA 2020 Statement", issuer: "PRISMA Group", kind: "Reporting guideline", description: "The Preferred Reporting Items for Systematic reviews and Meta-Analyses: a 27-item checklist and flow diagram for transparent reporting of systematic reviews.", url: "https://www.prisma-statement.org/" }),
    F({ key: "consort-2025", short: "CONSORT 2025", name: "CONSORT 2025 Statement", issuer: "CONSORT Group", kind: "Reporting guideline", description: "The updated Consolidated Standards of Reporting Trials: the minimum information a report of a randomised trial should contain.", url: "https://www.consort-spirit.org/" }),
    F({ key: "strobe", short: "STROBE", name: "STROBE Statement", issuer: "STROBE Initiative", kind: "Reporting guideline", description: "Strengthening the Reporting of Observational Studies in Epidemiology: checklists for cohort, case-control and cross-sectional studies.", url: "https://www.strobe-statement.org/" }),
    F({ key: "coreq", short: "COREQ", name: "Consolidated Criteria for Reporting Qualitative Research", issuer: "Tong, Sainsbury & Craig (2007)", kind: "Reporting guideline", description: "A 32-item checklist for reporting interview and focus-group studies, covering the research team, study design and analysis.", url: "https://www.equator-network.org/" }),
    F({ key: "srqr", short: "SRQR", name: "Standards for Reporting Qualitative Research", issuer: "O'Brien et al. (2014)", kind: "Reporting guideline", description: "A 21-item standard for reporting qualitative research across traditions and methods.", url: "https://www.equator-network.org/" }),
    F({ key: "methods-literature", short: "Research-methods literature", name: "Established quantitative, qualitative and mixed-methods research literature", issuer: "Scholarly literature", kind: "Reference literature", description: "The core methodological texts and peer-reviewed methods research that define accepted practice in each research tradition." }),
    F({ key: "fair", short: "FAIR Principles", name: "FAIR Guiding Principles for Scientific Data", issuer: "Wilkinson et al. (2016), GO FAIR", kind: "Principles", description: "Principles that make research data Findable, Accessible, Interoperable and Reusable, by people and by machines.", url: "https://www.go-fair.org/fair-principles/" }),

    /* ── Writing & publishing ── */
    F({ key: "icmje", short: "ICMJE", name: "ICMJE Recommendations", issuer: "International Committee of Medical Journal Editors", kind: "Recommendation", description: "Recommendations for the conduct, reporting, editing and publication of scholarly work, including the widely used authorship criteria.", url: "https://www.icmje.org/recommendations/" }),
    F({ key: "cope", short: "COPE", name: "COPE Core Practices", issuer: "Committee on Publication Ethics", kind: "Principles", description: "The core practices journals and publishers follow on ethics, misconduct allegations, authorship, peer review, corrections and appeals.", url: "https://publicationethics.org/" }),
    F({ key: "equator", short: "EQUATOR", name: "EQUATOR Network reporting guidelines", issuer: "EQUATOR Network", kind: "Reporting guideline", description: "The library of reporting guidelines for health and research study types, promoting complete and transparent research reports.", url: "https://www.equator-network.org/" }),
    F({ key: "apa-style", short: "APA Style", name: "Publication Manual of the American Psychological Association", issuer: "American Psychological Association", kind: "Style guide", description: "The author-date style and manuscript conventions used across the social and behavioural sciences, now in its seventh edition.", url: "https://apastyle.apa.org/" }),
    F({ key: "chicago", short: "Chicago", name: "The Chicago Manual of Style", issuer: "University of Chicago Press", kind: "Style guide", description: "The reference for editorial style, notes-bibliography and author-date citation, and publishing practice.", url: "https://www.chicagomanualofstyle.org/" }),
    F({ key: "mla", short: "MLA", name: "MLA Handbook", issuer: "Modern Language Association", kind: "Style guide", description: "The documentation style used in the humanities, built on a template of core source elements.", url: "https://style.mla.org/" }),
    F({ key: "ieee-style", short: "IEEE", name: "IEEE editorial conventions", issuer: "IEEE", kind: "Style guide", description: "The numbered citation style and editorial conventions used in engineering, computing and technology publishing." }),
    F({ key: "doi-metadata", short: "DOI & metadata", name: "DOI and scholarly metadata practices", issuer: "DOI Foundation, Crossref, DataCite, ORCID, ROR", kind: "Standard", description: "Persistent identifiers and the metadata that link publications, data, people and organisations across the scholarly record.", url: "https://www.doi.org/" }),
    F({ key: "open-access", short: "Open access (BOAI)", name: "Open-access publishing principles", issuer: "Budapest Open Access Initiative", kind: "Principles", description: "The founding definition of open access: free, immediate online availability of research with rights to reuse, and its later recommendations.", url: "https://www.budapestopenaccessinitiative.org/" }),
    F({ key: "creative-commons", short: "Creative Commons", name: "Creative Commons licences", issuer: "Creative Commons", kind: "Standard", description: "The standard public copyright licences (such as CC BY 4.0) that let authors grant reuse rights in advance.", url: "https://creativecommons.org/licenses/" }),

    /* ── Education & teaching ── */
    F({ key: "unesco-ict-cft", short: "UNESCO ICT CFT", name: "UNESCO ICT Competency Framework for Teachers", issuer: "UNESCO", kind: "Framework", description: "Defines the competencies teachers need to use information and communication technology across six aspects of their work, at three levels of practice." }),
    F({ key: "unesco-ai-cft", short: "UNESCO AI CFT", name: "UNESCO AI Competency Framework for Teachers", issuer: "UNESCO", kind: "Framework", description: "The 2024 framework of knowledge, skills and values teachers need to use AI ethically and effectively, from acquiring to creating." }),
    F({ key: "unesco-gced", short: "UNESCO GCED", name: "UNESCO Global Citizenship Education", issuer: "UNESCO", kind: "Framework", description: "UNESCO's guidance on learning that builds the knowledge, skills, values and attitudes for a just, peaceful, inclusive and sustainable world.", url: "https://www.unesco.org/en/global-citizenship-peace-education" }),
    F({ key: "oecd-compass", short: "OECD Learning Compass 2030", name: "OECD Learning Compass 2030", issuer: "OECD", kind: "Framework", description: "A learning framework describing the knowledge, skills, attitudes and values learners need to shape a better future, centred on student agency." }),
    F({ key: "blooms-revised", short: "Bloom's Revised Taxonomy", name: "Bloom's Revised Taxonomy", issuer: "Anderson & Krathwohl (2001)", kind: "Framework", description: "A classification of learning objectives across cognitive processes (remember to create) and knowledge dimensions, used to write and align outcomes." }),
    F({ key: "udl", short: "UDL", name: "Universal Design for Learning Guidelines", issuer: "CAST", kind: "Framework", description: "Guidelines for designing learning with multiple means of engagement, representation, and action and expression, so it works for every learner.", url: "https://udlguidelines.cast.org/" }),
    F({ key: "teacher-standards", short: "Teacher standards", name: "Applicable national teacher education standards", issuer: "National education authorities", kind: "Standard", description: "The professional standards for teachers set in each jurisdiction, which local delivery of the curriculum is mapped to." }),

    /* ── Psychology & behavioral sciences ── */
    F({ key: "apa-education", short: "APA education guidelines", name: "APA education and training guidelines", issuer: "American Psychological Association", kind: "Framework", description: "The APA's guidelines for psychology education and training, including the learning goals of the Guidelines for the Undergraduate Psychology Major." }),
    F({ key: "testing-standards", short: "Testing Standards", name: "Standards for Educational and Psychological Testing", issuer: "AERA, APA and NCME", kind: "Standard", description: "The joint professional standards for developing, evaluating and using tests, covering validity, reliability, fairness and test use.", url: "https://www.testingstandards.net/" }),
    F({ key: "psych-literature", short: "Psychological literature", name: "Established psychological research literature", issuer: "Scholarly literature", kind: "Reference literature", description: "The peer-reviewed evidence base and core texts of scientific psychology." }),
    F({ key: "biopsychosocial", short: "Biopsychosocial model", name: "Biopsychosocial models", issuer: "Engel (1977) and later work", kind: "Framework", description: "Models that explain health, behaviour and wellbeing through the interaction of biological, psychological and social factors." }),
    F({ key: "cognitive-behavioral", short: "Cognitive & behavioural theory", name: "Cognitive and behavioral theories", issuer: "Scholarly literature", kind: "Reference literature", description: "The theories of learning, cognition and behaviour change that underpin much of applied psychology." }),
    F({ key: "research-ethics", short: "Research ethics frameworks", name: "Research ethics frameworks", issuer: "Belmont Report, Declaration of Helsinki, professional ethics codes", kind: "Principles", description: "The principles of respect for persons, beneficence and justice, and the codes that govern research with human participants." }),

    /* ── Business & management ── */
    F({ key: "aacsb", short: "AACSB", name: "AACSB business accreditation standards", issuer: "AACSB International", kind: "Standard", description: "The standards business schools are accredited against, covering strategic management, learner success, thought leadership and societal impact.", url: "https://www.aacsb.edu/" }),
    F({ key: "iso-9001", short: "ISO 9001", name: "ISO 9001 quality management principles", issuer: "International Organization for Standardization", kind: "Standard", description: "The international standard for quality management systems, built on seven principles including customer focus, process approach and improvement.", url: "https://www.iso.org/iso-9001-quality-management.html" }),
    F({ key: "strategy-literature", short: "Strategic management literature", name: "Strategic management literature", issuer: "Scholarly literature", kind: "Reference literature", description: "The established theory and evidence on competitive strategy, resources and capabilities, and strategic change." }),
    F({ key: "coso", short: "COSO", name: "COSO internal control and enterprise risk management frameworks", issuer: "Committee of Sponsoring Organizations of the Treadway Commission", kind: "Framework", description: "The Internal Control–Integrated Framework and the Enterprise Risk Management framework used to design and assess controls and risk.", url: "https://www.coso.org/" }),
    F({ key: "oecd-rbc", short: "OECD RBC", name: "OECD Guidelines on Responsible Business Conduct", issuer: "OECD", kind: "Recommendation", description: "Government-backed recommendations for responsible business conduct, including due diligence on human rights, environment and integrity.", url: "https://mneguidelines.oecd.org/" }),
    F({ key: "pm-methods", short: "Project management", name: "Established project management methodologies", issuer: "PMI (PMBOK Guide), PRINCE2, Agile practice", kind: "Methodology", description: "The recognised bodies of knowledge and methods for planning, delivering and governing projects, predictive and adaptive." }),

    /* ── Economics & public policy ── */
    F({ key: "oecd-policy", short: "OECD policy analysis", name: "OECD policy analysis and economic statistics", issuer: "OECD", kind: "Reference literature", description: "Comparative policy reviews, economic outlooks and harmonised statistics used to analyse and benchmark public policy." }),
    F({ key: "world-bank", short: "World Bank research", name: "World Bank development research", issuer: "World Bank Group", kind: "Reference literature", description: "Research, data and evaluation on poverty, growth and development, including the World Development Report.", url: "https://www.worldbank.org/en/research" }),
    F({ key: "imf", short: "IMF frameworks", name: "IMF macroeconomic frameworks", issuer: "International Monetary Fund", kind: "Manual", description: "The statistical manuals and analytical frameworks for balance of payments, government finance and macroeconomic surveillance.", url: "https://www.imf.org/" }),
    F({ key: "un-sdgs", short: "UN SDGs", name: "UN Sustainable Development Goals", issuer: "United Nations", kind: "Framework", description: "The 17 goals and 169 targets of the 2030 Agenda for Sustainable Development, adopted by all UN Member States in 2015.", url: "https://sdgs.un.org/goals" }),
    F({ key: "public-admin-literature", short: "Public administration literature", name: "Public administration and development economics literature", issuer: "Scholarly literature", kind: "Reference literature", description: "The established scholarship on public institutions, governance and economic development." }),

    /* ── Science, technology & innovation ── */
    F({ key: "oecd-oslo", short: "OECD Oslo Manual", name: "OECD Oslo Manual", issuer: "OECD and Eurostat", kind: "Manual", description: "The international reference for collecting and using data on innovation in firms and other organisations.", url: "https://www.oecd.org/en/publications/oslo-manual-2018_9789264304604-en.html" }),
    F({ key: "unesco-open-science", short: "UNESCO Open Science", name: "UNESCO Recommendation on Open Science", issuer: "UNESCO", kind: "Recommendation", description: "The 2021 international framework defining open science and its values, principles and actions, adopted by 193 Member States.", url: "https://www.unesco.org/en/open-science" }),
    F({ key: "unesco-ai-ethics", short: "UNESCO AI Ethics", name: "UNESCO Recommendation on the Ethics of Artificial Intelligence", issuer: "UNESCO", kind: "Recommendation", description: "The first global standard on AI ethics (2021), grounding AI in human rights, dignity, transparency, fairness and human oversight.", url: "https://www.unesco.org/en/artificial-intelligence/recommendation-ethics" }),
    F({ key: "unesco-ai-cf", short: "UNESCO AI Competency", name: "UNESCO AI Competency Frameworks", issuer: "UNESCO", kind: "Framework", description: "UNESCO's 2024 AI competency frameworks for students and for teachers, describing what people need to understand and use AI responsibly." }),
    F({ key: "sci-eng-practice", short: "Scientific & engineering practice", name: "Established scientific and engineering research practices", issuer: "Scholarly and professional literature", kind: "Reference literature", description: "Accepted methods of experimentation, modelling, design and validation in the sciences and engineering." }),

    /* ── Social sciences & humanities ── */
    F({ key: "unesco-shs", short: "UNESCO social science", name: "UNESCO social science research principles", issuer: "UNESCO", kind: "Principles", description: "UNESCO's principles for social and human sciences research that informs policy, including its Management of Social Transformations programme." }),
    F({ key: "un-human-rights", short: "UN human rights instruments", name: "UN human rights instruments", issuer: "United Nations", kind: "Legal instrument", description: "The core international human rights treaties and declarations, from the Universal Declaration to the two International Covenants." }),
    F({ key: "interdisciplinary", short: "Interdisciplinary methods", name: "Interdisciplinary research methodologies", issuer: "Scholarly literature", kind: "Methodology", description: "Approaches that combine concepts and methods from several disciplines to study complex social questions." }),
    F({ key: "ssh-scholarship", short: "Social science & humanities scholarship", name: "Established social science and humanities scholarship", issuer: "Scholarly literature", kind: "Reference literature", description: "The classic and contemporary scholarship of the social sciences and humanities." }),

    /* ── Law & international studies ── */
    F({ key: "udhr", short: "UDHR", name: "Universal Declaration of Human Rights", issuer: "United Nations General Assembly (1948)", kind: "Legal instrument", description: "The foundational statement of the fundamental human rights to be universally protected.", url: "https://www.un.org/en/about-us/universal-declaration-of-human-rights" }),
    F({ key: "un-charter", short: "UN Charter", name: "Charter of the United Nations", issuer: "United Nations (1945)", kind: "Legal instrument", description: "The founding treaty of the United Nations, setting out its purposes, principles and organs, and the rules on the use of force.", url: "https://www.un.org/en/about-us/un-charter" }),
    F({ key: "intl-treaties", short: "International treaties", name: "Applicable international treaties", issuer: "States and international organisations", kind: "Legal instrument", description: "The treaties relevant to each subject, read with the Vienna Convention on the Law of Treaties." }),
    F({ key: "ilc", short: "ILC materials", name: "International Law Commission materials", issuer: "UN International Law Commission", kind: "Reference literature", description: "Draft articles, commentaries and reports through which the Commission codifies and develops international law.", url: "https://legal.un.org/ilc/" }),
    F({ key: "uncitral", short: "UNCITRAL", name: "UNCITRAL resources", issuer: "UN Commission on International Trade Law", kind: "Legal instrument", description: "Conventions, model laws and legislative guides that harmonise the law of international trade and commerce.", url: "https://uncitral.un.org/" }),
    F({ key: "ihl", short: "International humanitarian law", name: "International humanitarian law materials", issuer: "Geneva Conventions; ICRC", kind: "Legal instrument", description: "The rules that limit the effects of armed conflict, centred on the 1949 Geneva Conventions and their Additional Protocols.", url: "https://ihl-databases.icrc.org/" }),
    F({ key: "national-legal", short: "National legal sources", name: "National legal research and regulatory sources", issuer: "National legislatures, courts and regulators", kind: "Reference literature", description: "Legislation, case law and regulation of the jurisdictions learners work in." }),

    /* ── Professional & digital development ── */
    F({ key: "digcomp", short: "DigComp", name: "DigComp: European Digital Competence Framework", issuer: "European Commission Joint Research Centre", kind: "Framework", description: "Describes digital competence in five areas: information and data literacy, communication, content creation, safety and problem solving.", url: "https://joint-research-centre.ec.europa.eu/digcomp_en" }),
    F({ key: "iso-ms", short: "ISO management systems", name: "ISO management systems", issuer: "International Organization for Standardization", kind: "Standard", description: "The family of management system standards (quality, information security and others) that share a common high-level structure." }),
    F({ key: "pd-literature", short: "Professional development literature", name: "Established professional development literature", issuer: "Scholarly literature", kind: "Reference literature", description: "Research on workplace learning, professional competence and career development." }),
  ].map((f) => [f.key, f]),
);

export function getFramework(key: string): AcademyFramework | undefined {
  return ACADEMY_FRAMEWORKS[key];
}

/** The note that goes with every list of benchmark frameworks. */
export const FRAMEWORK_DISCLAIMER =
  "Benchmark references are curriculum-design inputs. They do not imply endorsement, certification or accreditation by the organisations named.";
