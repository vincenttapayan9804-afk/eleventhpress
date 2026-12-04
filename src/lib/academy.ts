/**
 * Academy: the Eleventh Press International Open Learning Resource Center.
 *
 * /academy lists the ten Centers; /academy/<slug> is one Center, offering
 * the same five learning formats (A–E). Pure data, shared by the views,
 * the route table, metadata and the sitemap.
 *
 * Honesty rule: the formats describe what each Center offers and how it is
 * accessed. No course, masterclass or resource is listed until it exists;
 * until then each format shows the "In preparation" state.
 */

export const ACADEMY = {
  name: "Eleventh Press International Open Learning Resource Center",
  tagline: "An Open Global Academy for Research, Education, Scholarship, and Professional Development.",
  mission:
    "To make quality research knowledge, educational resources, professional learning, and scholarly development accessible to individuals and institutions worldwide.",
} as const;

export type AcademyIcon =
  | "microscope" | "pen" | "school" | "brain" | "briefcase"
  | "landmark" | "cpu" | "book" | "scale" | "laptop";

export interface AcademyCenter {
  /** Two-digit number, "01"–"10". */
  number: string;
  slug: string;
  name: string;
  /** Subject areas, as listed by the Academy. */
  focus: string[];
  /** One-sentence description for cards and metadata. */
  summary: string;
  icon: AcademyIcon;
  cluster: AcademyCluster;
  /** Artwork for the Center, a path under /public without extension (.webp, -320.webp). */
  image: string;
}

/** Subject groupings used to filter the Centers. */
export const ACADEMY_CLUSTERS = [
  "Research & Scholarship",
  "Education & Behaviour",
  "Business, Economics & Law",
  "Science, Society & Digital",
] as const;
export type AcademyCluster = (typeof ACADEMY_CLUSTERS)[number];

export const ACADEMY_CENTERS: AcademyCenter[] = [
  {
    number: "01",
    slug: "research-methodology",
    name: "Center of Research & Methodology",
    focus: ["Research methods", "Statistics", "Systematic reviews", "Research design"],
    summary: "How to plan, conduct and analyse rigorous research, from the first question to the final dataset.",
    icon: "microscope",
    cluster: ACADEMY_CLUSTERS[0],
    image: "/disciplines/mathematics",
  },
  {
    number: "02",
    slug: "academic-writing-publishing",
    name: "Center of Academic Writing & Publishing",
    focus: ["Academic writing", "Manuscript preparation", "Peer review", "Journal publishing"],
    summary: "Writing clearly for scholarly audiences and taking a manuscript through peer review to publication.",
    icon: "pen",
    cluster: ACADEMY_CLUSTERS[0],
    image: "/disciplines/language-literature",
  },
  {
    number: "03",
    slug: "education-teaching",
    name: "Center of Education & Teaching",
    focus: ["Pedagogy", "Curriculum", "Assessment", "Educational research"],
    summary: "Evidence-based teaching, curriculum design and assessment for educators at every level.",
    icon: "school",
    cluster: ACADEMY_CLUSTERS[1],
    image: "/disciplines/education",
  },
  {
    number: "04",
    slug: "psychology-behavioral-sciences",
    name: "Center of Psychology & Behavioral Sciences",
    focus: ["Psychology", "Behaviour", "Cognition", "Learning", "Organisational behaviour"],
    summary: "How people think, learn and behave, as individuals and inside organisations.",
    icon: "brain",
    cluster: ACADEMY_CLUSTERS[1],
    image: "/disciplines/psychology",
  },
  {
    number: "05",
    slug: "business-management",
    name: "Center of Business & Management",
    focus: ["Management", "Entrepreneurship", "Leadership", "Strategy", "Operations"],
    summary: "Leading teams, building ventures and running organisations well.",
    icon: "briefcase",
    cluster: ACADEMY_CLUSTERS[2],
    image: "/disciplines/business",
  },
  {
    number: "06",
    slug: "economics-public-policy",
    name: "Center of Economics & Public Policy",
    focus: ["Economics", "Public administration", "Governance", "Policy research"],
    summary: "Economic reasoning, public institutions and research that informs policy.",
    icon: "landmark",
    cluster: ACADEMY_CLUSTERS[2],
    image: "/disciplines/economics",
  },
  {
    number: "07",
    slug: "science-technology-innovation",
    name: "Center of Science, Technology & Innovation",
    focus: ["AI", "Digital technologies", "Scientific literacy", "Innovation"],
    summary: "Understanding and applying AI, digital technologies and the scientific method.",
    icon: "cpu",
    cluster: ACADEMY_CLUSTERS[3],
    image: "/disciplines/computer-science",
  },
  {
    number: "08",
    slug: "social-sciences-humanities",
    name: "Center of Social Sciences & Humanities",
    focus: ["Sociology", "Communication", "History", "Culture", "Humanities"],
    summary: "Societies, cultures, histories and the ways people communicate.",
    icon: "book",
    cluster: ACADEMY_CLUSTERS[3],
    image: "/disciplines/sociology",
  },
  {
    number: "09",
    slug: "law-international-studies",
    name: "Center of Law & International Studies",
    focus: ["Legal research", "International relations", "Governance", "Human rights"],
    summary: "Legal research, international relations and the protection of human rights.",
    icon: "scale",
    cluster: ACADEMY_CLUSTERS[2],
    image: "/disciplines/environmental-science",
  },
  {
    number: "10",
    slug: "professional-digital-development",
    name: "Center of Professional & Digital Development",
    focus: ["Digital literacy", "Research productivity", "Professional competencies"],
    summary: "The digital and professional skills that make researchers and practitioners effective.",
    icon: "laptop",
    cluster: ACADEMY_CLUSTERS[3],
    image: "/disciplines/technology",
  },
];

export type AcademyAccess = "free" | "free-premium";

export interface AcademyFormat {
  letter: "A" | "B" | "C" | "D" | "E";
  key: "courses" | "masterclasses" | "resources" | "laboratories" | "programs";
  title: string;
  description: string;
  /** "free": free access. "free-premium": free and premium tiers. */
  access: AcademyAccess;
  /** Optional paid International CPD Accredited Certificate available. */
  cpd: boolean;
  /** How it is delivered, in two or three words. */
  mode: string;
  /** What the format contains, as the Academy lists it. */
  includes: string[];
}

export const ACADEMY_FORMATS: AcademyFormat[] = [
  {
    letter: "A",
    key: "courses",
    title: "Open Courses",
    description: "Free self-paced learning modules with lessons, readings, activities, and assessments.",
    access: "free",
    cpd: true,
    mode: "Self-paced online",
    includes: ["Lessons", "Readings", "Activities", "Assessments"],
  },
  {
    letter: "B",
    key: "masterclasses",
    title: "Open Masterclasses",
    description: "Recorded and live expert-led educational sessions, demonstrations, and discussions.",
    access: "free",
    cpd: true,
    mode: "Live and on demand",
    includes: ["Live expert-led sessions", "Recorded sessions", "Demonstrations", "Discussions"],
  },
  {
    letter: "C",
    key: "resources",
    title: "Open Educational Resources",
    description: "Downloadable textbooks, manuals, research guides, worksheets, templates, and reference materials.",
    access: "free",
    cpd: false,
    mode: "Downloadable",
    includes: ["Textbooks", "Manuals", "Research guides", "Worksheets", "Templates", "Reference materials"],
  },
  {
    letter: "D",
    key: "laboratories",
    title: "Practical Learning Laboratories",
    description:
      "Interactive calculators, research simulations, methodology exercises, data analysis demonstrations, and educational tools.",
    access: "free",
    cpd: false,
    mode: "Interactive, in the browser",
    includes: ["Interactive calculators", "Research simulations", "Methodology exercises", "Data analysis demonstrations", "Educational tools"],
  },
  {
    letter: "E",
    key: "programs",
    title: "Professional Development Programs",
    description: "Structured learning pathways with assessments, projects, and completion certificates where appropriate.",
    access: "free-premium",
    cpd: true,
    mode: "Structured pathways",
    includes: ["Structured learning pathways", "Assessments", "Projects", "Completion certificates where appropriate"],
  },
];

/** The access line shown under a format, as the Academy words it. */
export function academyAccessLabel(f: Pick<AcademyFormat, "access" | "cpd">): string {
  const base = f.access === "free-premium" ? "Free and premium" : "Free access";
  return f.cpd ? `${base} (with optional paid International CPD Accredited Certificates)` : base;
}

export function getAcademyCenter(slug: string | null | undefined): AcademyCenter | undefined {
  return slug ? ACADEMY_CENTERS.find((c) => c.slug === slug) : undefined;
}

/** Path of a Center's page. */
export function academyCenterPath(slug: string): string {
  return `/academy/${slug}`;
}
