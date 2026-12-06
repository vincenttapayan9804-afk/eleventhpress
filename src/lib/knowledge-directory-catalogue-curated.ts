/**
 * Fourth part of the curated catalogue (added 2026-12-06): listings found by
 * hand for areas whose organisers publish no feed, and every course of Open
 * Yale Courses (read from oyc.yale.edu on 2026-12-06).
 *
 * Same rules as the rest of the catalogue: official pages only, our own
 * words, and a date only when the organiser published it. Most selective
 * programmes here carry no dates, so they show as "dates vary" until a
 * checker adds the current round.
 */
import type { CatalogueEntry } from "@/lib/knowledge-directory-catalogue";

type Extra = Partial<Omit<CatalogueEntry, "key" | "title" | "organiserName" | "officialUrl" | "area" | "summary">>;

const ANNUAL = "Applications open once a year. Check the official page for the current round's dates and rules before you apply.";

/** Free to use, always open. */
function free(key: string, title: string, organiserName: string, officialUrl: string, area: string, summary: string, extra: Extra = {}): CatalogueEntry {
  return {
    key, title, organiserName, officialUrl, area, summary,
    funding: "FREE_ACCESS", hasFee: false, selection: "OPEN_ENROLMENT", format: "VIRTUAL",
    eligibleCountries: ["WORLDWIDE"], levels: ["ANY"], fields: ["ANY"], languages: ["en"], rolling: true,
    ...extra,
  };
}

/** A selective programme whose dates are set each round. */
function prog(key: string, title: string, organiserName: string, officialUrl: string, area: string, summary: string, extra: Extra = {}): CatalogueEntry {
  return {
    key, title, organiserName, officialUrl, area, summary,
    funding: "NOT_STATED", hasFee: null, selection: "COMPETITIVE", format: "IN_PERSON",
    fields: ["ANY"], languages: ["en"], howToApply: ANNUAL,
    ...extra,
  };
}

/** One Open Yale Courses lecture course. */
function yale(key: string, title: string, officialUrl: string, summary: string, field: string): CatalogueEntry {
  return free(key, title, "Yale University", officialUrl, "free-learning", summary, {
    subtype: "Free online course", fields: [field], levels: ["UNDERGRADUATE", "ANY"], organiserUrl: "https://oyc.yale.edu/",
    howToApply: "Open the course page and start with lecture 1. Nothing to register for; Open Yale Courses does not give certificates or credit.",
  });
}

const NO_FEE = "Free to apply.";

export const CURATED_CATALOGUE: readonly CatalogueEntry[] = [
  // ── Scholarships and fellowships for study ───────────────────────────────
  prog("marshall-scholarships", "Marshall Scholarships", "Marshall Aid Commemoration Commission", "https://www.marshallscholarship.org/", "scholarships",
    "Graduate study at any UK university for young Americans of high ability, funded by the UK government. Usually covers a one- or two-year degree.",
    { areas: ["mobility"], subtype: "Graduate scholarship", funding: "FULLY_FUNDED", coverage: ["TUITION", "LIVING", "TRAVEL"], hasFee: false, eligibleCountries: ["US"], levels: ["MASTERS", "DOCTORAL"], location: "United Kingdom" }),
  prog("yenching-academy", "Yenching Academy of Peking University", "Peking University", "https://yenchingacademy.pku.edu.cn/", "scholarships",
    "A fully funded interdisciplinary master's in China Studies at Peking University for graduates from China and the rest of the world.",
    { areas: ["mobility"], subtype: "Master's scholarship", funding: "FULLY_FUNDED", hasFee: false, eligibleCountries: ["WORLDWIDE"], levels: ["MASTERS"], location: "Beijing, China" }),
  prog("aauw-international-fellowships", "AAUW International Fellowships", "American Association of University Women", "https://www.aauw.org/resources/programs/international-fellowships/", "scholarships",
    "Awards for women who are not US citizens or permanent residents to study full time in the United States: about $20,000 for a master's and $25,000 for a doctorate, per the official page.",
    { areas: ["inclusion"], subtype: "Graduate fellowship for women", funding: "PARTIALLY_FUNDED", fundingNote: "$20,000 (master's) or $25,000 (doctorate), as stated by AAUW.", hasFee: false, eligibleCountries: ["WORLDWIDE"], levels: ["MASTERS", "DOCTORAL"], location: "United States", eligibilityNote: "Women who are not US citizens or permanent residents, with a strong academic record. Check the official page for current fields and rules." }),
  prog("owsd-phd-fellowships", "OWSD PhD Fellowships", "Organization for Women in Science for the Developing World", "https://owsd.net/phd-fellowships", "scholarships",
    "PhD study in science, technology, engineering or maths at a host institute in another developing country, for women scientists from eligible countries. Social sciences and humanities are not covered.",
    { areas: ["inclusion", "research"], subtype: "PhD fellowship for women", funding: "FULLY_FUNDED", hasFee: false, levels: ["DOCTORAL"], fields: ["science", "engineering"], eligibilityNote: "Women scientists from the science- and technology-lagging countries listed by OWSD. Check the official page for the current call." }),
  prog("rotary-peace-fellowships", "Rotary Peace Fellowships", "Rotary International", "https://www.rotary.org/en/get-involved/our-programs/peace-fellowships", "mentorship",
    "Fully funded master's degrees and professional certificates in peace and development at Rotary Peace Centers at partner universities around the world.",
    { areas: ["scholarships", "social-impact"], subtype: "Peace fellowship", funding: "FULLY_FUNDED", hasFee: false, eligibleCountries: ["WORLDWIDE"], levels: ["MASTERS", "PROFESSIONAL"], eligibilityNote: "For professionals working in peace and development. Active Rotary members and current university students can't apply; check the official page." }),
  prog("humphrey-fellowship", "Hubert H. Humphrey Fellowship Program", "US Department of State (Fulbright)", "https://exchanges.state.gov/non-us/program/hubert-h-humphrey-fellowship-program", "mentorship",
    "Ten months of non-degree study and professional experience at a US university for mid-career professionals, part of the Fulbright family of exchanges.",
    { areas: ["professional", "mobility"], subtype: "Mid-career fellowship", funding: "FULLY_FUNDED", hasFee: false, levels: ["PROFESSIONAL"], location: "United States", eligibilityNote: "Mid-career professionals from eligible countries, applying through the US embassy or Fulbright commission. Check the official page." }),

  // ── Research ─────────────────────────────────────────────────────────────
  prog("google-phd-fellowship", "Google PhD Fellowship Program", "Google Research", "https://research.google/programs-and-events/phd-fellowship/", "research",
    "Funding and a Google Research mentor for outstanding PhD students in computer science and related fields. Students are usually nominated by their university.",
    { areas: ["digital", "mentorship"], subtype: "PhD fellowship", funding: "FULLY_FUNDED", hasFee: false, levels: ["DOCTORAL"], fields: ["computer science"], selection: "INVITATION", eligibilityNote: "Full-time PhD students at eligible universities, normally nominated by the university. Check the official page for this year's research areas and countries." }),
  prog("leverhulme-ecf", "Leverhulme Early Career Fellowships", "The Leverhulme Trust", "https://www.leverhulme.ac.uk/early-career-fellowships", "research",
    "Three-year fellowships at UK universities and research organisations for researchers early in their careers, in any subject.",
    { areas: ["mentorship"], subtype: "Postdoctoral fellowship", funding: "PARTIALLY_FUNDED", hasFee: false, levels: ["POSTDOCTORAL", "EARLY_CAREER"], location: "United Kingdom", eligibilityNote: "Researchers within a few years of their PhD who don't hold a permanent academic post. Check the official page for exact rules." }),
  prog("wenner-gren-grants", "Wenner-Gren Foundation grants and fellowships", "Wenner-Gren Foundation", "https://wennergren.org/", "research",
    "Grants and fellowships for anthropological research worldwide, including dissertation fieldwork, postdoctoral writing and workshops.",
    { subtype: "Research grant", hasFee: false, eligibleCountries: ["WORLDWIDE"], levels: ["DOCTORAL", "POSTDOCTORAL", "PROFESSIONAL"], fields: ["anthropology"] }),
  prog("fulbright-scholar-program", "Fulbright Scholar Program", "US Department of State (Fulbright)", "https://fulbrightscholars.org/", "research",
    "Teaching and research awards abroad for US academics and professionals, and awards for non-US scholars to come to the United States.",
    { areas: ["mobility"], subtype: "Scholar award", funding: "FULLY_FUNDED", hasFee: false, levels: ["POSTDOCTORAL", "PROFESSIONAL", "EDUCATOR"] }),
  prog("ned-reagan-fascell", "Reagan-Fascell Democracy Fellows Program", "National Endowment for Democracy", "https://www.ned.org/fellowships/reagan-fascell-democracy-fellows-program/", "mentorship",
    "Five-month fellowships in Washington, DC for democracy activists, journalists and scholars, mainly from developing and non-democratic countries.",
    { areas: ["social-impact", "research"], subtype: "Democracy fellowship", funding: "FULLY_FUNDED", hasFee: false, levels: ["PROFESSIONAL"], location: "Washington, DC, United States",
      closes: "2027-01-05", timezone: "America/New_York", sourceUrl: "https://ned.org/fellowships/reagan-fascell-democracy-fellows-program/applying-for-a-fellowship/",
      howToApply: "Apply online through NED by the deadline for the 2027–2028 fellowships. Recommendation letters are due a week later; former fellows can't apply again." }),

  // ── Awards and competitions ──────────────────────────────────────────────
  prog("falling-walls-lab", "Falling Walls Lab", "Falling Walls Foundation", "https://falling-walls.com/lab/apply", "awards",
    "Three-minute pitches of research ideas at local Labs around the world; winners go on to the global final in Berlin. There are no fees to take part.",
    { areas: ["entrepreneurship", "events"], subtype: "Pitch competition", hasFee: false, feeNote: NO_FEE, eligibleCountries: ["WORLDWIDE"], levels: ["UNDERGRADUATE", "MASTERS", "DOCTORAL", "EARLY_CAREER"], eligibilityNote: "Individuals only; apply to one Lab, ideally the nearest. Travel to a local Lab isn't covered." }),
  prog("stockholm-junior-water-prize", "Stockholm Junior Water Prize", "Stockholm International Water Institute", "https://siwi.org/stockholm-junior-water-prize", "awards",
    "An international competition for secondary school students with water research projects. National winners compete at World Water Week in Stockholm.",
    { areas: ["research"], subtype: "Youth science prize", hasFee: false, levels: ["SECONDARY"], fields: ["science", "environment"], eligibilityNote: "Students aged about 15 to 20 enter through their country's national competition. Check the official page for national organisers." }),
  prog("james-dyson-award", "James Dyson Award", "James Dyson Foundation", "https://www.jamesdysonaward.org/", "awards",
    "An international design and engineering award for students and recent graduates with an invention that solves a real problem.",
    { areas: ["entrepreneurship"], subtype: "Design award", hasFee: false, levels: ["UNDERGRADUATE", "MASTERS", "EARLY_CAREER"], fields: ["engineering", "design"] }),
  prog("ioi", "International Olympiad in Informatics", "IOI", "https://ioinformatics.org/", "awards",
    "The world programming olympiad for secondary school students. Each country picks its team through a national olympiad.",
    { areas: ["digital"], subtype: "Olympiad", hasFee: false, levels: ["SECONDARY"], fields: ["computer science"], selection: "INVITATION", eligibilityNote: "Selected through your country's national informatics olympiad." }),
  prog("zayed-sustainability-prize", "Zayed Sustainability Prize", "Zayed Sustainability Prize (UAE)", "https://zayedsustainabilityprize.com/", "awards",
    "Awards for organisations and high schools with sustainability solutions in health, food, energy, water and climate action.",
    { areas: ["social-impact", "entrepreneurship"], subtype: "Sustainability prize", hasFee: false, levels: ["ORGANISATION", "SECONDARY"] }),

  // ── Careers ──────────────────────────────────────────────────────────────
  prog("world-bank-ypp", "World Bank Group Young Professionals Program", "World Bank Group", "https://www.worldbank.org/en/about/careers/programs-and-internships/young-professionals-program", "careers",
    "The World Bank Group's leadership programme for young professionals in development: a two-year start with rotations, followed by a contract on good performance.",
    { areas: ["mentorship"], subtype: "Graduate programme", funding: "NOT_STATED", hasFee: false, levels: ["MASTERS", "DOCTORAL", "EARLY_CAREER"], location: "Washington, DC and country offices", eligibilityNote: "Citizens of World Bank Group member countries under the age limit. Official emails only come from worldbankgroup.org, worldbank.org, ifc.org or hirevue.com." }),
  prog("un-jpo-programme", "UN Junior Professional Officer Programme", "UN DESA", "https://jpo.desa.un.org/", "careers",
    "Two- to three-year posts in UN organisations for young professionals, sponsored by their own governments. Each donor country runs its own call.",
    { subtype: "Junior professional post", hasFee: false, levels: ["MASTERS", "EARLY_CAREER"], eligibilityNote: "Nationals of the donor countries that sponsor JPOs (some also fund candidates from developing countries). Check your country's call on the official site." }),
  prog("imf-economist-program", "IMF Economist Program", "International Monetary Fund", "https://www.imf.org/en/about/careers/economist-program", "careers",
    "A three-year rotational programme for new PhD economists, who join the IMF as economists working on countries, research and policy from the start.",
    { subtype: "PhD economist programme", hasFee: false, levels: ["DOCTORAL", "EARLY_CAREER"], fields: ["economics"], location: "Washington, DC", eligibilityNote: "Recent PhD graduates (or within a year of finishing) in economics or a related field, nationals of IMF member countries, under the age limit." }),

  // ── Networks and communities ─────────────────────────────────────────────
  free("the-carpentries", "The Carpentries community", "The Carpentries", "https://carpentries.org/", "networks",
    "A global community that teaches researchers coding and data skills. Join as a learner, helper or certified volunteer instructor.",
    { areas: ["digital", "professional"], subtype: "Community", fields: ["computer science"] }),
  free("r-ladies-global", "R-Ladies Global", "R-Ladies Global", "https://rladies.org/", "networks",
    "A worldwide network of local chapters promoting gender diversity in the R programming community. Meetups and events are free.",
    { areas: ["inclusion", "digital"], subtype: "Community", fields: ["computer science"] }),
  free("pyladies", "PyLadies", "PyLadies", "https://pyladies.com/", "networks",
    "An international mentorship group with local chapters that helps more women become active in the Python open-source community.",
    { areas: ["inclusion", "digital", "mentorship"], subtype: "Community", fields: ["computer science"] }),
  free("research-data-alliance", "Research Data Alliance", "Research Data Alliance", "https://www.rd-alliance.org/", "networks",
    "A global community building the social and technical bridges for open data sharing. Individual membership is free.",
    { areas: ["open-knowledge"], subtype: "Membership", levels: ["DOCTORAL", "POSTDOCTORAL", "PROFESSIONAL"] }),
  free("cc-global-network", "Creative Commons Global Network", "Creative Commons", "https://network.creativecommons.org/", "networks",
    "A network of people and organisations working for open knowledge and culture, with country chapters and working platforms.",
    { areas: ["open-knowledge"], subtype: "Membership" }),
  free("wids-worldwide", "Women in Data Science (WiDS) Worldwide", "WiDS Worldwide", "https://www.widsworldwide.org/", "networks",
    "A global initiative with conferences, datathons, podcasts and local ambassador events supporting women in data science.",
    { areas: ["inclusion", "events", "digital"], subtype: "Community", fields: ["computer science"] }),

  // ── Social impact ────────────────────────────────────────────────────────
  prog("teach-for-all", "Teach For All network", "Teach For All", "https://teachforall.org/", "social-impact",
    "A network of independent national programmes in more than 60 countries that recruit graduates to teach in under-served schools. Each partner runs its own recruitment.",
    { areas: ["careers"], subtype: "Teaching programme", hasFee: false, levels: ["UNDERGRADUATE", "EARLY_CAREER"], howToApply: "Find the partner programme in your country on the official site and apply to it directly." }),
  free("distributed-proofreaders", "Distributed Proofreaders", "Distributed Proofreaders", "https://www.pgdp.net/", "social-impact",
    "Volunteers proofread scanned public-domain books page by page to create free ebooks for Project Gutenberg. Do as little as a page a day.",
    { areas: ["open-knowledge"], subtype: "Online volunteering" }),
  free("folding-at-home", "Folding@home", "Folding@home Consortium", "https://foldingathome.org/", "social-impact",
    "Lend your computer's spare power to simulations of protein folding that help research into diseases. Free software, run from home.",
    { areas: ["research"], subtype: "Citizen science", fields: ["biology"] }),
  prog("vso-volunteering", "VSO volunteering", "VSO", "https://www.vsointernational.org/", "social-impact",
    "Volunteer placements with an international development charity, working on education, health and livelihoods. VSO covers volunteers' main costs.",
    { areas: ["mobility"], subtype: "Volunteer placement", hasFee: false, levels: ["PROFESSIONAL", "EARLY_CAREER"] }),

  // ── Digital skills ───────────────────────────────────────────────────────
  free("github-skills", "GitHub Skills", "GitHub", "https://skills.github.com/", "digital",
    "Short, hands-on courses that run inside GitHub itself: Git, pull requests, GitHub Actions, Pages and more. Free with a GitHub account.",
    { subtype: "Free online course", fields: ["computer science"] }),
  free("exercism", "Exercism", "Exercism", "https://exercism.org/", "digital",
    "Coding practice in over 70 programming languages, with optional free mentoring from volunteers. Run by a not-for-profit.",
    { areas: ["mentorship"], subtype: "Practice platform", fields: ["computer science"] }),
  free("itu-academy", "ITU Academy", "International Telecommunication Union", "https://academy.itu.int/", "digital",
    "The UN agency for digital technologies' training platform, with many free online courses on digital policy, cybersecurity and connectivity.",
    { areas: ["professional"], subtype: "Online training", levels: ["PROFESSIONAL"], feeNote: "Many courses are free; some charge a fee, shown on each course." }),
  free("alison-free-courses", "Alison free courses", "Alison", "https://alison.com/", "professional",
    "Thousands of free online courses in workplace skills, IT, health and languages. Learning is free; certificates cost extra.",
    { areas: ["free-learning"], subtype: "Free online course", feeNote: "Courses are free. Certificates and an ad-free plan cost extra." }),

  // ── Events ───────────────────────────────────────────────────────────────
  prog("igf", "Internet Governance Forum", "United Nations", "https://www.intgovforum.org/", "events",
    "The UN's yearly multi-stakeholder forum on internet policy, with a global meeting, online participation and national and regional IGFs.",
    { areas: ["digital"], subtype: "UN forum", selection: "OPEN_ENROLMENT", format: "HYBRID", hasFee: false, eligibleCountries: ["WORLDWIDE"], levels: ["ANY"] }),
  prog("rightscon", "RightsCon", "Access Now", "https://www.rightscon.org/", "events",
    "The world's leading summit on human rights in the digital age, bringing together activists, technologists, companies and governments.",
    { areas: ["digital", "social-impact"], subtype: "Summit", selection: "OPEN_ENROLMENT", format: "HYBRID", eligibleCountries: ["WORLDWIDE"], levels: ["ANY"] }),
  prog("lindau-nobel", "Lindau Nobel Laureate Meetings", "Council for the Lindau Nobel Laureate Meetings", "https://www.lindau-nobel.org/", "events",
    "A yearly week in Lindau, Germany where young scientists meet Nobel laureates. Young scientists take part after nomination by an academic partner.",
    { areas: ["mentorship", "research"], subtype: "Scientific meeting", selection: "COMPETITIVE", levels: ["UNDERGRADUATE", "MASTERS", "DOCTORAL", "POSTDOCTORAL"], fields: ["science"], location: "Lindau, Germany" }),
  free("fosdem", "FOSDEM", "FOSDEM", "https://fosdem.org/", "events",
    "A free, volunteer-run weekend for free and open-source software developers in Brussels, held every year. No registration needed.",
    { areas: ["digital"], subtype: "Conference", format: "IN_PERSON", location: "Brussels, Belgium", fields: ["computer science"], rolling: false }),
  prog("world-water-week", "World Water Week", "Stockholm International Water Institute", "https://worldwaterweek.org/", "events",
    "The yearly global conference on water and development in Stockholm, with an online programme for those who can't travel.",
    { areas: ["social-impact"], subtype: "Conference", selection: "OPEN_ENROLMENT", format: "HYBRID", fields: ["environment"], location: "Stockholm, Sweden" }),
  prog("mozfest", "Mozilla Festival (MozFest)", "Mozilla Foundation", "https://www.mozillafestival.org/", "events",
    "A festival for people building a more open, trustworthy internet and AI, with sessions run by the community.",
    { areas: ["digital"], subtype: "Festival", selection: "OPEN_ENROLMENT", format: "HYBRID" }),

  // ── Mobility and exchange ────────────────────────────────────────────────
  prog("ceepus", "CEEPUS academic exchange", "CEEPUS", "https://www.ceepus.info/", "mobility",
    "Grants for students and teachers to study or teach at partner universities in Central and Eastern Europe through university networks.",
    { subtype: "Exchange programme", funding: "PARTIALLY_FUNDED", hasFee: false, levels: ["UNDERGRADUATE", "MASTERS", "DOCTORAL", "EDUCATOR"], eligibilityNote: "Students and teachers at universities in CEEPUS member countries that belong to an approved network." }),
  prog("yes-exchange", "Kennedy-Lugar Youth Exchange and Study (YES)", "US Department of State", "https://www.yesprograms.org/", "mobility",
    "Scholarships for secondary school students from countries with significant Muslim populations to spend an academic year in the United States.",
    { subtype: "Youth exchange", funding: "FULLY_FUNDED", hasFee: false, levels: ["SECONDARY"], location: "United States" }),
  prog("cbyx", "Congress-Bundestag Youth Exchange", "US Department of State and German Bundestag", "https://www.usagermanyscholarship.org/", "mobility",
    "A full scholarship for American high school students and young professionals to spend a year in Germany.",
    { subtype: "Youth exchange", funding: "FULLY_FUNDED", hasFee: false, eligibleCountries: ["US"], levels: ["SECONDARY", "EARLY_CAREER"], location: "Germany" }),
  prog("wusc-student-refugee-program", "WUSC Student Refugee Program", "World University Service of Canada", "https://srp.wusc.ca/", "inclusion",
    "Resettles refugee students to Canada and supports them to study at a Canadian college or university, funded by local student committees.",
    { areas: ["scholarships", "mobility"], subtype: "Refugee scholarship", funding: "FULLY_FUNDED", hasFee: false, levels: ["UNDERGRADUATE"], location: "Canada", eligibilityNote: "Refugee students in the countries where the programme runs. Check the official page for this year's countries." }),

  // ── Open knowledge and digital libraries ─────────────────────────────────
  free("open-library", "Open Library", "Internet Archive", "https://openlibrary.org/", "open-knowledge", "A web page for every book, with millions of books to read or borrow digitally for free.", { subtype: "Digital library" }),
  free("dpla", "Digital Public Library of America", "DPLA", "https://dp.la/", "open-knowledge", "Millions of free images, texts, videos and sounds from libraries, archives and museums across the United States.", { subtype: "Digital library" }),
  free("biodiversity-heritage-library", "Biodiversity Heritage Library", "Biodiversity Heritage Library", "https://www.biodiversitylibrary.org/", "open-knowledge", "The world's largest open-access digital library of biodiversity and natural history literature.", { subtype: "Digital library", fields: ["biology"] }),
  free("plos", "PLOS open access journals", "Public Library of Science", "https://plos.org/", "open-knowledge", "A non-profit publisher of open-access journals in science and medicine; every article is free to read and reuse.", { subtype: "Open access publisher", fields: ["science", "health"], feeNote: "Reading is free. Authors pay a publication fee unless they get a waiver." }),
  free("semantic-scholar", "Semantic Scholar", "Allen Institute for AI", "https://www.semanticscholar.org/", "open-knowledge", "A free, AI-powered search engine for over 200 million scientific papers, with summaries and citation links.", { areas: ["research"], subtype: "Research search engine" }),
  free("base-search", "BASE (Bielefeld Academic Search Engine)", "Bielefeld University Library", "https://www.base-search.net/", "open-knowledge", "One of the largest search engines for academic documents on the web, much of it open access.", { subtype: "Research search engine" }),
  free("unpaywall", "Unpaywall", "OurResearch", "https://unpaywall.org/", "open-knowledge", "Finds free, legal copies of research papers. Use the browser extension or look up any DOI.", { subtype: "Open access tool" }),
  free("open-textbook-library", "Open Textbook Library", "University of Minnesota", "https://open.umn.edu/opentextbooks/", "open-knowledge", "Hundreds of free, openly licensed university textbooks, many reviewed by faculty.", { areas: ["free-learning"], subtype: "Open textbooks", levels: ["UNDERGRADUATE"] }),
  free("gallica", "Gallica", "Bibliothèque nationale de France", "https://gallica.bnf.fr/", "open-knowledge", "The National Library of France's free digital library: millions of books, newspapers, manuscripts, maps and images.", { subtype: "Digital library", languages: ["fr", "en"] }),
  free("trove", "Trove", "National Library of Australia", "https://trove.nla.gov.au/", "open-knowledge", "Free search across Australian libraries, with digitised newspapers, books, pictures and archives.", { subtype: "Digital library" }),
  free("ajol", "African Journals Online (AJOL)", "AJOL", "https://www.ajol.info/", "open-knowledge", "The largest online collection of peer-reviewed journals published in Africa, many of them open access.", { subtype: "Journal platform" }),
  free("redalyc", "Redalyc", "Autonomous University of the State of Mexico", "https://www.redalyc.org/", "open-knowledge", "A free platform of open-access scientific journals from Latin America, Spain and Portugal.", { subtype: "Journal platform", languages: ["es", "pt", "en"] }),
  free("j-stage", "J-STAGE", "Japan Science and Technology Agency", "https://www.jstage.jst.go.jp/", "open-knowledge", "Japan's platform for academic journals and conference papers, with many articles free to read.", { subtype: "Journal platform", languages: ["ja", "en"] }),
  free("wikisource", "Wikisource", "Wikimedia Foundation", "https://wikisource.org/", "open-knowledge", "A free library of public-domain and freely licensed texts, transcribed and proofread by volunteers in many languages.", { subtype: "Digital library" }),

  // ── Free courses: Open Yale Courses ──────────────────────────────────────
  yale("yale-afam-162", "African American History: From Emancipation to the Present (2010) (Open Yale Courses)", "https://oyc.yale.edu/african-american-studies/afam-162", "AFAM 162, a complete Yale undergraduate course in african american studies taught by Jonathan Holloway: every lecture as video and audio with full transcripts, plus the syllabus and readings list. Free, with no sign-up.", "humanities"),
  yale("yale-amst-246", "Hemingway, Fitzgerald, Faulkner (Open Yale Courses)", "https://oyc.yale.edu/american-studies/amst-246", "AMST 246, a complete Yale undergraduate course in american studies taught by Wai Chee Dimock: every lecture as video and audio with full transcripts, plus the syllabus and readings list. Free, with no sign-up.", "humanities"),
  yale("yale-astr-160", "Frontiers and Controversies in Astrophysics (Open Yale Courses)", "https://oyc.yale.edu/astronomy/astr-160", "ASTR 160, a complete Yale undergraduate course in astronomy taught by Charles Bailyn: every lecture as video and audio with full transcripts, plus the syllabus and readings list. Free, with no sign-up.", "science"),
  yale("yale-beng-100", "Frontiers of Biomedical Engineering (Open Yale Courses)", "https://oyc.yale.edu/biomedical-engineering/beng-100", "BENG 100, a complete Yale undergraduate course in biomedical engineering taught by W. Mark Saltzman: every lecture as video and audio with full transcripts, plus the syllabus and readings list. Free, with no sign-up.", "engineering"),
  yale("yale-chem-125a", "Freshman Organic Chemistry I (Open Yale Courses)", "https://oyc.yale.edu/chemistry/chem-125a", "CHEM 125a, a complete Yale undergraduate course in chemistry taught by J. Michael McBride: every lecture as video and audio with full transcripts, plus the syllabus and readings list. Free, with no sign-up.", "chemistry"),
  yale("yale-chem-125b", "Freshman Organic Chemistry II (Open Yale Courses)", "https://oyc.yale.edu/chemistry/chem-125b", "CHEM 125b, a complete Yale undergraduate course in chemistry taught by J. Michael McBride: every lecture as video and audio with full transcripts, plus the syllabus and readings list. Free, with no sign-up.", "chemistry"),
  yale("yale-clcv-205", "Introduction to Ancient Greek History (Open Yale Courses)", "https://oyc.yale.edu/classics/clcv-205", "CLCV 205, a complete Yale undergraduate course in classics taught by Donald Kagan: every lecture as video and audio with full transcripts, plus the syllabus and readings list. Free, with no sign-up.", "humanities"),
  yale("yale-eeb-122", "Principles of Evolution, Ecology and Behavior (Open Yale Courses)", "https://oyc.yale.edu/ecology-and-evolutionary-biology/eeb-122", "EEB 122, a complete Yale undergraduate course in ecology and evolutionary biology taught by Stephen C. Stearns: every lecture as video and audio with full transcripts, plus the syllabus and readings list. Free, with no sign-up.", "biology"),
  yale("yale-econ-252-08", "Financial Markets (2008) (Open Yale Courses)", "https://oyc.yale.edu/economics/econ-252-08", "ECON 252, a complete Yale undergraduate course in economics taught by Robert J. Shiller: every lecture as video and audio with full transcripts, plus the syllabus and readings list. Free, with no sign-up.", "economics"),
  yale("yale-econ-252", "Financial Markets (2011) (Open Yale Courses)", "https://oyc.yale.edu/economics/econ-252", "ECON 252, a complete Yale undergraduate course in economics taught by Robert J. Shiller: every lecture as video and audio with full transcripts, plus the syllabus and readings list. Free, with no sign-up.", "economics"),
  yale("yale-econ-251", "Financial Theory (Open Yale Courses)", "https://oyc.yale.edu/economics/econ-251", "ECON 251, a complete Yale undergraduate course in economics taught by John Geanakoplos: every lecture as video and audio with full transcripts, plus the syllabus and readings list. Free, with no sign-up.", "economics"),
  yale("yale-econ-159", "Game Theory (Open Yale Courses)", "https://oyc.yale.edu/economics/econ-159", "ECON 159, a complete Yale undergraduate course in economics taught by Ben Polak: every lecture as video and audio with full transcripts, plus the syllabus and readings list. Free, with no sign-up.", "economics"),
  yale("yale-engl-300", "Introduction to Theory of Literature (Open Yale Courses)", "https://oyc.yale.edu/english/engl-300", "ENGL 300, a complete Yale undergraduate course in english taught by Paul H. Fry: every lecture as video and audio with full transcripts, plus the syllabus and readings list. Free, with no sign-up.", "humanities"),
  yale("yale-engl-220", "Milton (Open Yale Courses)", "https://oyc.yale.edu/english/engl-220", "ENGL 220, a complete Yale undergraduate course in english taught by John Rogers: every lecture as video and audio with full transcripts, plus the syllabus and readings list. Free, with no sign-up.", "humanities"),
  yale("yale-engl-310", "Modern Poetry (Open Yale Courses)", "https://oyc.yale.edu/english/engl-310", "ENGL 310, a complete Yale undergraduate course in english taught by Langdon Hammer: every lecture as video and audio with full transcripts, plus the syllabus and readings list. Free, with no sign-up.", "humanities"),
  yale("yale-engl-291", "The American Novel Since 1945 (Open Yale Courses)", "https://oyc.yale.edu/english/engl-291", "ENGL 291, a complete Yale undergraduate course in english taught by Amy Hungerford: every lecture as video and audio with full transcripts, plus the syllabus and readings list. Free, with no sign-up.", "humanities"),
  yale("yale-evst-255", "Environmental Politics and Law (Open Yale Courses)", "https://oyc.yale.edu/environmental-studies/evst-255", "EVST 255, a complete Yale undergraduate course in environmental studies taught by John Wargo: every lecture as video and audio with full transcripts, plus the syllabus and readings list. Free, with no sign-up.", "environment"),
  yale("yale-gg-140", "The Atmosphere, the Ocean, and Environmental Change (Open Yale Courses)", "https://oyc.yale.edu/geology-and-geophysics/gg-140", "GG 140, a complete Yale undergraduate course in geology and geophysics taught by Ronald B. Smith: every lecture as video and audio with full transcripts, plus the syllabus and readings list. Free, with no sign-up.", "science"),
  yale("yale-hist-116", "The American Revolution (Open Yale Courses)", "https://oyc.yale.edu/history/hist-116", "HIST 116, a complete Yale undergraduate course in history taught by Joanne Freeman: every lecture as video and audio with full transcripts, plus the syllabus and readings list. Free, with no sign-up.", "history"),
  yale("yale-hist-119", "The Civil War and Reconstruction Era, 1845-1877 (Open Yale Courses)", "https://oyc.yale.edu/history/hist-119", "HIST 119, a complete Yale undergraduate course in history taught by David W. Blight: every lecture as video and audio with full transcripts, plus the syllabus and readings list. Free, with no sign-up.", "history"),
  yale("yale-hist-210", "The Early Middle Ages, 284\u20131000 (Open Yale Courses)", "https://oyc.yale.edu/history/hist-210", "HIST 210, a complete Yale undergraduate course in history taught by Paul Freedman: every lecture as video and audio with full transcripts, plus the syllabus and readings list. Free, with no sign-up.", "history"),
  yale("yale-hist-202", "European Civilization, 1648-1945 (Open Yale Courses)", "https://oyc.yale.edu/history/hist-202", "HIST 202, a complete Yale undergraduate course in history taught by John Merriman: every lecture as video and audio with full transcripts, plus the syllabus and readings list. Free, with no sign-up.", "history"),
  yale("yale-hist-234", "Epidemics in Western Society Since 1600 (Open Yale Courses)", "https://oyc.yale.edu/history/hist-234", "HIST 234, a complete Yale undergraduate course in history taught by Frank Snowden: every lecture as video and audio with full transcripts, plus the syllabus and readings list. Free, with no sign-up.", "history"),
  yale("yale-hist-251", "Early Modern England: Politics, Religion, and Society under the Tudors and Stuarts (Open Yale Courses)", "https://oyc.yale.edu/history/hist-251", "HIST 251, a complete Yale undergraduate course in history taught by Keith E. Wrightson: every lecture as video and audio with full transcripts, plus the syllabus and readings list. Free, with no sign-up.", "history"),
  yale("yale-hist-276", "France Since 1871 (Open Yale Courses)", "https://oyc.yale.edu/history/hist-276", "HIST 276, a complete Yale undergraduate course in history taught by John Merriman: every lecture as video and audio with full transcripts, plus the syllabus and readings list. Free, with no sign-up.", "history"),
  yale("yale-hsar-252", "Roman Architecture (Open Yale Courses)", "https://oyc.yale.edu/history-of-art/hsar-252", "HSAR 252, a complete Yale undergraduate course in history of art taught by Diana E. E. Kleiner: every lecture as video and audio with full transcripts, plus the syllabus and readings list. Free, with no sign-up.", "arts"),
  yale("yale-ital-310", "Dante in Translation (Open Yale Courses)", "https://oyc.yale.edu/italian-language-and-literature/ital-310", "ITAL 310, a complete Yale undergraduate course in italian language and literature taught by Giuseppe Mazzotta: every lecture as video and audio with full transcripts, plus the syllabus and readings list. Free, with no sign-up.", "humanities"),
  yale("yale-mcdb-150", "Global Problems of Population Growth (Open Yale Courses)", "https://oyc.yale.edu/molecular-cellular-and-developmental-biology/mcdb-150", "MCDB 150, a complete Yale undergraduate course in molecular, cellular and developmental biology taught by Robert Wyman: every lecture as video and audio with full transcripts, plus the syllabus and readings list. Free, with no sign-up.", "biology"),
  yale("yale-phil-181", "Philosophy and the Science of Human Nature (Open Yale Courses)", "https://oyc.yale.edu/philosophy/phil-181", "PHIL 181, a complete Yale undergraduate course in philosophy taught by Tamar Gendler: every lecture as video and audio with full transcripts, plus the syllabus and readings list. Free, with no sign-up.", "philosophy"),
  yale("yale-phil-176", "Death (Open Yale Courses)", "https://oyc.yale.edu/death/phil-176", "PHIL 176, a complete Yale undergraduate course in philosophy taught by Shelly Kagan: every lecture as video and audio with full transcripts, plus the syllabus and readings list. Free, with no sign-up.", "philosophy"),
  yale("yale-phys-200", "Fundamentals of Physics I (Open Yale Courses)", "https://oyc.yale.edu/physics/phys-200", "PHYS 200, a complete Yale undergraduate course in physics taught by Ramamurti Shankar: every lecture as video and audio with full transcripts, plus the syllabus and readings list. Free, with no sign-up.", "physics"),
  yale("yale-phys-201", "Fundamentals of Physics II (Open Yale Courses)", "https://oyc.yale.edu/physics/phys-201", "PHYS 201, a complete Yale undergraduate course in physics taught by Ramamurti Shankar: every lecture as video and audio with full transcripts, plus the syllabus and readings list. Free, with no sign-up.", "physics"),
  yale("yale-plsc-114", "Introduction to Political Philosophy (Open Yale Courses)", "https://oyc.yale.edu/political-science/plsc-114", "PLSC 114, a complete Yale undergraduate course in political science taught by Steven B. Smith: every lecture as video and audio with full transcripts, plus the syllabus and readings list. Free, with no sign-up.", "political science"),
  yale("yale-plsc-270", "Capitalism: Success, Crisis, and Reform (Open Yale Courses)", "https://oyc.yale.edu/political-science/plsc-270", "PLSC 270, a complete Yale undergraduate course in political science taught by Douglas W. Rae: every lecture as video and audio with full transcripts, plus the syllabus and readings list. Free, with no sign-up.", "political science"),
  yale("yale-psyc-110", "Introduction to Psychology (Open Yale Courses)", "https://oyc.yale.edu/introduction-psychology/psyc-110", "PSYC 110, a complete Yale undergraduate course in psychology taught by Paul Bloom: every lecture as video and audio with full transcripts, plus the syllabus and readings list. Free, with no sign-up.", "psychology"),
  yale("yale-psyc-123", "The Psychology, Biology and Politics of Food (Open Yale Courses)", "https://oyc.yale.edu/psychology/psyc-123", "PSYC 123, a complete Yale undergraduate course in psychology taught by Kelly D. Brownell: every lecture as video and audio with full transcripts, plus the syllabus and readings list. Free, with no sign-up.", "psychology"),
  yale("yale-rlst-152", "Introduction to the New Testament History and Literature (Open Yale Courses)", "https://oyc.yale.edu/religious-studies/rlst-152", "RLST 152, a complete Yale undergraduate course in religious studies taught by Dale B. Martin: every lecture as video and audio with full transcripts, plus the syllabus and readings list. Free, with no sign-up.", "humanities"),
  yale("yale-rlst-145", "Introduction to the Old Testament (Hebrew Bible) (Open Yale Courses)", "https://oyc.yale.edu/religious-studies/rlst-145", "RLST 145, a complete Yale undergraduate course in religious studies taught by Christine Hayes: every lecture as video and audio with full transcripts, plus the syllabus and readings list. Free, with no sign-up.", "humanities"),
  yale("yale-socy-151", "Foundations of Modern Social Theory (Open Yale Courses)", "https://oyc.yale.edu/sociology/socy-151", "SOCY 151, a complete Yale undergraduate course in sociology taught by Iv\u00e1n Szel\u00e9nyi: every lecture as video and audio with full transcripts, plus the syllabus and readings list. Free, with no sign-up.", "social sciences"),
  yale("yale-span-300", "Cervantes' Don Quixote (Open Yale Courses)", "https://oyc.yale.edu/spanish-and-portuguese/span-300", "SPAN 300, a complete Yale undergraduate course in spanish and portuguese taught by Roberto Gonz\u00e1lez Echevarr\u00eda: every lecture as video and audio with full transcripts, plus the syllabus and readings list. Free, with no sign-up.", "humanities"),];
