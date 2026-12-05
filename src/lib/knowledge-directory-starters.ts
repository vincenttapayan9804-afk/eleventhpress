/**
 * Starter drafts for the Open International Knowledge Directory.
 *
 * Well-known programmes with their official links, so a checker has
 * something to start from. They load as unpublished DRAFTS only, on request
 * from the review desk, and never go live by themselves.
 *
 * On purpose there are NO dates, amounts or eligibility details here: those
 * change every cycle and must be copied from the organiser's current page by
 * the person checking, who then publishes. Funding is only set where the
 * programme's own name or nature makes it certain.
 */
import type { Funding, Format, Selection } from "@/lib/knowledge-directory";

export interface StarterDraft {
  key: string;
  title: string;
  organiserName: string;
  officialUrl: string;
  area: string;
  areas?: string[];
  summary: string;
  funding: Funding;
  selection: Selection;
  format: Format;
  hasFee?: boolean;
  checkNote: string;
}

const CHECK = "Starter draft. Copy the current dates, eligibility, coverage and fee from the official page, then publish.";

export const STARTER_DRAFTS: readonly StarterDraft[] = [
  { key: "chevening", title: "Chevening Scholarships", organiserName: "UK Government (FCDO)", officialUrl: "https://www.chevening.org/scholarships/", area: "scholarships", areas: ["mobility"],
    summary: "One-year master's study in the United Kingdom for future leaders from eligible countries and territories.", funding: "FULLY_FUNDED", selection: "COMPETITIVE", format: "IN_PERSON", checkNote: CHECK },
  { key: "commonwealth-uk", title: "Commonwealth Scholarships", organiserName: "Commonwealth Scholarship Commission in the UK", officialUrl: "https://cscuk.fcdo.gov.uk/", area: "scholarships",
    summary: "Master's and PhD study in the United Kingdom for candidates from eligible Commonwealth countries.", funding: "FULLY_FUNDED", selection: "COMPETITIVE", format: "IN_PERSON", checkNote: CHECK },
  { key: "fulbright-foreign", title: "Fulbright Foreign Student Program", organiserName: "US Department of State", officialUrl: "https://foreign.fulbrightonline.org/", area: "scholarships", areas: ["mobility"],
    summary: "Graduate study and research in the United States for students and young professionals. Funding and rules vary by country.", funding: "NOT_STATED", selection: "COMPETITIVE", format: "IN_PERSON", checkNote: CHECK },
  { key: "erasmus-mundus", title: "Erasmus Mundus Joint Masters", organiserName: "European Union (Erasmus+)", officialUrl: "https://erasmus-plus.ec.europa.eu/", area: "scholarships", areas: ["mobility"],
    summary: "Joint master's degrees studied in two or more European countries, with EU scholarships for top-ranked applicants.", funding: "NOT_STATED", selection: "COMPETITIVE", format: "IN_PERSON", checkNote: CHECK },
  { key: "daad", title: "DAAD scholarships for study and research in Germany", organiserName: "German Academic Exchange Service (DAAD)", officialUrl: "https://www.daad.de/en/", area: "scholarships", areas: ["research"],
    summary: "A searchable database of funding for international students and researchers in Germany. Coverage depends on the programme.", funding: "NOT_STATED", selection: "COMPETITIVE", format: "IN_PERSON", checkNote: CHECK },
  { key: "msca-pf", title: "MSCA Postdoctoral Fellowships", organiserName: "European Commission", officialUrl: "https://marie-sklodowska-curie-actions.ec.europa.eu/", area: "research", areas: ["mobility"],
    summary: "Salaried research fellowships for postdoctoral researchers who move to another country to work with a host organisation.", funding: "PAID", selection: "COMPETITIVE", format: "IN_PERSON", checkNote: CHECK },
  { key: "erc-starting", title: "ERC Starting Grants", organiserName: "European Research Council", officialUrl: "https://erc.europa.eu/", area: "research",
    summary: "Funding for talented early-career researchers to build their own team and carry out frontier research in Europe.", funding: "NOT_STATED", selection: "COMPETITIVE", format: "IN_PERSON", checkNote: CHECK },
  { key: "grants-gov", title: "Grants.gov federal funding opportunities", organiserName: "US federal grant-making agencies", officialUrl: "https://www.grants.gov/", area: "research",
    summary: "The official search for US federal grant calls. Most calls require a US-registered organisation to apply.", funding: "NOT_STATED", selection: "COMPETITIVE", format: "VIRTUAL", checkNote: CHECK },
  { key: "openlearn", title: "OpenLearn free courses", organiserName: "The Open University", officialUrl: "https://www.open.edu/openlearn/", area: "free-learning",
    summary: "Hundreds of free short online courses, many with a free statement of participation on completion.", funding: "FREE_ACCESS", selection: "OPEN_ENROLMENT", format: "VIRTUAL", hasFee: false, checkNote: CHECK },
  { key: "mit-ocw", title: "MIT OpenCourseWare", organiserName: "Massachusetts Institute of Technology", officialUrl: "https://ocw.mit.edu/", area: "free-learning", areas: ["open-knowledge"],
    summary: "Course materials from thousands of MIT courses, free to use and share under an open licence. No sign-up needed.", funding: "FREE_ACCESS", selection: "OPEN_ENROLMENT", format: "VIRTUAL", hasFee: false, checkNote: CHECK },
  { key: "openstax", title: "OpenStax free textbooks", organiserName: "OpenStax, Rice University", officialUrl: "https://openstax.org/", area: "free-learning", areas: ["open-knowledge"],
    summary: "Peer-reviewed, openly licensed textbooks for college and school courses, free to read online or download.", funding: "FREE_ACCESS", selection: "OPEN_ENROLMENT", format: "VIRTUAL", hasFee: false, checkNote: CHECK },
  { key: "elements-of-ai", title: "Elements of AI", organiserName: "University of Helsinki and MinnaLearn", officialUrl: "https://www.elementsofai.com/", area: "free-learning", areas: ["digital"],
    summary: "A free introductory online course on artificial intelligence for non-specialists, available in many languages.", funding: "FREE_ACCESS", selection: "OPEN_ENROLMENT", format: "VIRTUAL", hasFee: false, checkNote: CHECK },
  { key: "gresham-lectures", title: "Gresham College free public lectures", organiserName: "Gresham College", officialUrl: "https://www.gresham.ac.uk/", area: "events", areas: ["free-learning"],
    summary: "Free public lectures held in London and streamed online, with recordings available afterwards.", funding: "FREE_ACCESS", selection: "OPEN_ENROLMENT", format: "HYBRID", hasFee: false, checkNote: CHECK },
  { key: "gsoc", title: "Google Summer of Code", organiserName: "Google", officialUrl: "https://summerofcode.withgoogle.com/", area: "careers", areas: ["digital"],
    summary: "Paid, mentored work on open-source software projects for new contributors.", funding: "PAID", selection: "COMPETITIVE", format: "VIRTUAL", checkNote: CHECK },
  { key: "hult-prize", title: "Hult Prize", organiserName: "Hult Prize Foundation", officialUrl: "https://www.hultprize.org/", area: "entrepreneurship", areas: ["awards"],
    summary: "A global competition for student-led social enterprises.", funding: "NOT_STATED", selection: "COMPETITIVE", format: "HYBRID", checkNote: CHECK },
  { key: "commonwealth-short-story", title: "Commonwealth Short Story Prize", organiserName: "Commonwealth Foundation", officialUrl: "https://www.commonwealthfoundation.com/", area: "awards",
    summary: "An annual prize for unpublished short fiction by citizens of Commonwealth countries.", funding: "NOT_STATED", selection: "COMPETITIVE", format: "VIRTUAL", checkNote: CHECK },
  { key: "unv-online", title: "UN Volunteers online volunteering", organiserName: "United Nations Volunteers (UNV)", officialUrl: "https://app.unv.org/", area: "social-impact",
    summary: "Volunteer online for organisations working on sustainable development around the world.", funding: "FREE_ACCESS", selection: "OPEN_ENROLMENT", format: "VIRTUAL", hasFee: false, checkNote: CHECK },
];
