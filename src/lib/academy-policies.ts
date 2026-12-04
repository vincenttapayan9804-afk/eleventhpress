/**
 * Academy policies: the governance framework of the Eleventh Press
 * International Open Learning Resource Center.
 *
 * /academy/policies lists them; /academy/policies/<slug> is one policy.
 * Pure data, shared by the views, the route table, metadata and the sitemap.
 *
 * Honesty rule: each policy names the external standards, frameworks and
 * laws it is benchmarked against. Naming them describes alignment, not
 * certification, accreditation or endorsement by those bodies, and the
 * policies say so. Where a policy commits the Academy to a format the
 * platform does not issue yet (W3C Verifiable Credentials, Open Badges),
 * it says that too.
 */

import type { ContactTopicKey } from "./contact-topics";

export type AcademyPolicyIcon =
  | "integrity" | "ai" | "citation" | "course" | "appeals"
  | "accessibility" | "copyright" | "privacy" | "instructor" | "credential";

/** An external standard, framework, law or initiative a policy is benchmarked against. */
export interface PolicyStandard {
  name: string;
  /** Issuing body and year. */
  source: string;
  /** What the policy takes from it. */
  use: string;
}

export interface PolicyTerm {
  term: string;
  meaning: string;
}

export interface PolicyTable {
  caption: string;
  head: string[];
  rows: string[][];
}

export interface PolicySection {
  id: string;
  title: string;
  /** Paragraphs. */
  body?: string[];
  /** Bulleted provisions. */
  points?: string[];
  /** Numbered steps (a procedure). */
  steps?: { title: string; text: string }[];
  /** Defined terms. */
  terms?: PolicyTerm[];
  table?: PolicyTable;
  /** Paragraphs shown after the list, table or steps. */
  after?: string[];
}

export interface AcademyPolicy {
  slug: string;
  title: string;
  /** Short label for menus and cards. */
  short: string;
  icon: AcademyPolicyIcon;
  /** One or two sentences for cards and metadata. */
  summary: string;
  /** Who the policy applies to. */
  appliesTo: string[];
  /** Months between scheduled reviews. */
  reviewMonths: number;
  /** Contact-form topic for questions and reports under this policy. */
  contact: ContactTopicKey;
  contactLabel: string;
  standards: PolicyStandard[];
  sections: PolicySection[];
  /** Slugs of related policies. */
  related: string[];
}

/** Version, dates and ownership shared by the whole framework. */
export const ACADEMY_POLICY_FRAMEWORK = {
  version: "1.0",
  effective: "December 1, 2026",
  effectiveIso: "2026-12-01",
  owner: "Academy Academic Standards Office",
  /** Shown on every policy: how the named standards relate to the Academy. */
  alignmentNote:
    "This policy is benchmarked against the standards, frameworks and laws listed with it. Naming them describes how the Academy's practice is aligned; it is not a claim of certification, accreditation, membership or endorsement by any of those bodies.",
  principles: [
    { title: "Open by default", text: "Learning is free to access. Rules exist to protect learners and the value of their achievements, not to restrict access." },
    { title: "Fair and proportionate", text: "Every decision about a person is made by a human, with reasons, a chance to respond and a route of appeal." },
    { title: "Transparent", text: "Policies, criteria and procedures are published in full before they are applied, with version and review dates." },
    { title: "Internationally benchmarked", text: "Each policy is aligned with recognised global standards, so learners and institutions anywhere can rely on it." },
  ],
  governance: [
    {
      title: "Ownership and approval",
      text: "The Academy Academic Standards Office owns these policies, maintains them and approves changes. Each Center applies them in its own field and may add discipline-specific guidance, but may not lower a standard set here.",
    },
    {
      title: "Precedence",
      text: "Where the law of a learner's country gives stronger rights, the law prevails. The site-wide Terms of Use and Privacy Policy apply to the Academy as to the rest of the site; these policies add the rules specific to teaching, learning, assessment and credentials.",
    },
    {
      title: "Changes and review",
      text: "Each policy is reviewed at least once in the period stated on it, and sooner when a law, standard or the Academy's own practice changes. Material changes are announced on the policy page at least 30 days before they take effect, and never apply retroactively to an assessment already submitted.",
    },
    {
      title: "Working days and language",
      text: "Time limits are given in working days: Monday to Friday, excluding public holidays in the Philippines. The English text is authoritative; translations are provided for convenience.",
    },
  ],
} as const;

export const ACADEMY_POLICIES: AcademyPolicy[] = [
  /* ───────────────────────────── 1. Academic integrity ───────────────────────────── */
  {
    slug: "academic-integrity",
    title: "Academic Integrity Policy",
    short: "Academic Integrity",
    icon: "integrity",
    summary:
      "The values every learner, instructor and contributor commits to, what counts as academic misconduct, and the fair, proportionate procedure used when a concern is raised.",
    appliesTo: ["Learners", "Instructors", "Contributors", "Assessors", "Academy staff"],
    reviewMonths: 12,
    contact: "integrity",
    contactLabel: "Report an integrity concern",
    standards: [
      { name: "The Fundamental Values of Academic Integrity (3rd ed.)", source: "International Center for Academic Integrity (ICAI), 2021", use: "The six values the policy is built on: honesty, trust, fairness, respect, responsibility and courage." },
      { name: "Glossary for Academic Integrity", source: "European Network for Academic Integrity (ENAI), 2018", use: "Definitions of plagiarism, collusion, contract cheating, fabrication and related misconduct." },
      { name: "Academic Integrity Charter", source: "Quality Assurance Agency for Higher Education (QAA, UK), 2020", use: "An education-first approach, shared responsibility and consistent, proportionate outcomes." },
      { name: "Higher Education Standards Framework, Standard 5.2", source: "TEQSA, Australia, 2021", use: "Policies that promote integrity, mitigate foreseeable risks and respond to breaches." },
      { name: "Standards and Guidelines for Quality Assurance in the EHEA (ESG), Standard 1.3", source: "ENQA, ESU, EUA and EURASHE, 2015", use: "Consistent assessment, and formal procedures for misconduct and appeals." },
      { name: "European Code of Conduct for Research Integrity (revised)", source: "ALLEA, 2023", use: "Integrity expectations for research done within Academy programs and laboratories." },
    ],
    sections: [
      {
        id: "purpose",
        title: "Purpose",
        body: [
          "Open learning only has value if people can trust what it certifies. This policy sets out the values the Academy holds every member of its community to, defines academic misconduct, and establishes a fair procedure for handling concerns.",
          "The Academy treats integrity as something to be taught, not only enforced. Most concerns are resolved through guidance; formal penalties are reserved for deliberate or serious breaches.",
        ],
      },
      {
        id: "scope",
        title: "Scope",
        body: [
          "The policy applies to all ten Centers and all five learning formats. It matters most where work is assessed or a credential is issued: assessments in Open Courses, projects and assessments in Professional Development Programs, and any assessment leading to an International CPD Accredited Certificate.",
          "It also covers conduct in shared spaces (masterclass discussions, laboratory submissions, community forums) and the integrity of materials written by instructors and contributors.",
        ],
      },
      {
        id: "values",
        title: "Our values",
        body: ["Members of the Academy community commit to the six fundamental values of academic integrity:"],
        terms: [
          { term: "Honesty", meaning: "Presenting your own work truthfully, acknowledging every source and every kind of help, including generative AI." },
          { term: "Trust", meaning: "Behaving so that learners, instructors, employers and verifiers can rely on the work and the credentials the Academy issues." },
          { term: "Fairness", meaning: "Applying the same clear standards to everyone, and giving everyone a fair hearing." },
          { term: "Respect", meaning: "Valuing other people's ideas, work and identity, and engaging with them in good faith." },
          { term: "Responsibility", meaning: "Owning your work and your conduct, and helping to keep the community's standards." },
          { term: "Courage", meaning: "Acting on these values when it is difficult, including raising a concern." },
        ],
      },
      {
        id: "misconduct",
        title: "What counts as academic misconduct",
        terms: [
          { term: "Plagiarism", meaning: "Presenting another person's words, ideas, data, images or code as your own, with or without intent, by omitting or obscuring the source." },
          { term: "Self-plagiarism (recycling)", meaning: "Resubmitting work you have already submitted for credit, at the Academy or elsewhere, without permission from the assessor." },
          { term: "Collusion", meaning: "Working with others on work that must be your own, or allowing others to copy your work." },
          { term: "Contract cheating", meaning: "Having a third party (a person, a service or a paid or unpaid helper) complete all or part of assessed work for you." },
          { term: "Unauthorised use of AI", meaning: "Using generative AI beyond what an assessment permits, or without the disclosure the Responsible AI Use Policy requires." },
          { term: "Fabrication and falsification", meaning: "Inventing or altering data, results, sources, citations or quotations." },
          { term: "Impersonation", meaning: "Having someone else take an assessment or attend a session in your place, or doing so for someone else." },
          { term: "Assessment misconduct", meaning: "Using unauthorised materials or help during an assessment, or obtaining, sharing or selling assessment questions or answers." },
          { term: "Credential misrepresentation", meaning: "Altering, forging or falsely claiming an Academy certificate, or misstating what it certifies." },
          { term: "Facilitation", meaning: "Knowingly helping another person commit any of the above." },
        ],
      },
      {
        id: "prevention",
        title: "Prevention and education",
        points: [
          "Every learner completes a short academic-integrity orientation before their first assessment that leads to a certificate.",
          "Every assessment brief states what help, materials and level of AI use are permitted.",
          "Assessments are designed to make misconduct difficult and unrewarding: authentic tasks, personalised prompts, varied question banks and staged submissions for projects.",
          "Learners make a short integrity declaration when they submit certificate-bearing work.",
          "Submissions may be checked with text-similarity software. A similarity score is a prompt for human review, never a finding in itself, and AI-detection scores are never used as the sole evidence of misconduct.",
          "The Center of Academic Writing & Publishing provides open guidance on referencing, paraphrasing and responsible AI use.",
        ],
      },
      {
        id: "outcomes",
        title: "Proportionate outcomes",
        body: ["Outcomes take account of intent, seriousness, the learner's experience, any earlier findings and any mitigating circumstances."],
        table: {
          caption: "Levels of concern and typical outcomes",
          head: ["Level", "Typical example", "Typical outcome"],
          rows: [
            ["Poor academic practice", "A first instance of weak paraphrasing or incomplete referencing, without intent to deceive", "Guidance and the chance to correct and resubmit; no formal finding is recorded"],
            ["Misconduct", "Deliberate copying of part of an assignment, or undisclosed AI use where it was not permitted", "The assessment is failed, with one further attempt; a finding is recorded"],
            ["Serious misconduct", "Contract cheating, impersonation, fabricated data, or repeated misconduct", "The program or certificate assessment is failed; any certificate is withheld or revoked; certificate-bearing assessment may be suspended for up to 12 months"],
            ["Credential fraud", "Forging or altering an Academy certificate", "Revocation; the verification record shows the revocation; the matter may be reported where the law requires or permits"],
          ],
        },
      },
      {
        id: "procedure",
        title: "How a concern is handled",
        steps: [
          { title: "Report", text: "Anyone may raise a concern through the contact form (Integrity topic), with the evidence they have. Reports can be made confidentially." },
          { title: "Preliminary review", text: "Within 10 working days, an integrity officer with no involvement in the assessment decides whether there is a case to answer." },
          { title: "Notice and response", text: "If there is, the learner receives the concern, the evidence and this policy, and has 10 working days to respond in writing or at a recorded online meeting." },
          { title: "Decision", text: "The officer (or, for serious misconduct and credential fraud, a panel of three including one member from outside the Center) decides on the balance of probabilities and gives written reasons within 20 working days of the response." },
          { title: "Appeal", text: "The learner may appeal under the Learner Assessment and Appeals Policy." },
        ],
        after: [
          "Cases are confidential and handled only by those who need to know. No one with a conflict of interest takes part. Records are kept as set out in the Privacy and Data Protection Policy.",
        ],
      },
      {
        id: "staff",
        title: "Instructors, contributors and staff",
        body: [
          "Academy materials are held to the same standard as learner work. Plagiarism, fabrication or undisclosed AI generation in course materials, and misuse of assessment content, are handled under the Instructor and Contributor Policy, and affected materials are corrected or withdrawn.",
        ],
      },
      {
        id: "reporting",
        title: "Raising a concern safely",
        body: [
          "No one is disadvantaged for raising a concern in good faith, even if it is not upheld. Knowingly false or malicious reports are themselves a breach of this policy.",
        ],
      },
    ],
    related: ["responsible-ai", "research-citation", "assessment-appeals", "credential-verification"],
  },

  /* ───────────────────────────── 2. Responsible AI ───────────────────────────── */
  {
    slug: "responsible-ai",
    title: "Responsible AI Use Policy",
    short: "Responsible AI Use",
    icon: "ai",
    summary:
      "How learners, instructors and contributors may use generative AI, what must be disclosed, what is never permitted, and the limits the Academy places on its own use of AI.",
    appliesTo: ["Learners", "Instructors", "Contributors", "Assessors", "Academy staff and systems"],
    reviewMonths: 6,
    contact: "integrity",
    contactLabel: "Ask about AI use",
    standards: [
      { name: "Recommendation on the Ethics of Artificial Intelligence", source: "UNESCO, 2021", use: "Human rights, human oversight, transparency, fairness and accountability as the basis of every AI use." },
      { name: "Guidance for Generative AI in Education and Research", source: "UNESCO, 2023", use: "A human-centred approach to generative AI in teaching, learning and research, including age-appropriate use." },
      { name: "AI Competency Frameworks for Students and for Teachers", source: "UNESCO, 2024", use: "The AI literacy the Academy teaches and expects of its instructors." },
      { name: "OECD AI Principles", source: "OECD Council Recommendation on AI, 2019, revised 2024", use: "Trustworthy, transparent, robust and accountable AI." },
      { name: "Artificial Intelligence Act, Regulation (EU) 2024/1689", source: "European Union, 2024", use: "AI literacy (Art. 4), the ban on emotion recognition in education (Art. 5), the high-risk status of AI used to assess learners (Annex III) and transparency duties (Art. 50)." },
      { name: "AI Risk Management Framework 1.0 and Generative AI Profile (NIST AI 600-1)", source: "US National Institute of Standards and Technology, 2023 and 2024", use: "Identifying and managing the risks of AI systems the Academy uses." },
      { name: "ISO/IEC 42001:2023, AI management systems", source: "ISO/IEC, 2023", use: "Keeping an inventory of AI systems, with owners, purposes and risk assessments." },
      { name: "Authorship and AI tools (position statement)", source: "Committee on Publication Ethics (COPE), 2023", use: "AI tools cannot be authors; humans remain accountable for the work." },
    ],
    sections: [
      {
        id: "purpose",
        title: "Purpose and principles",
        body: [
          "Generative AI can widen access to learning, and it can also undermine it. This policy lets learners and educators use AI openly and productively while protecting the integrity of assessment, the accuracy of what the Academy teaches and the rights of the people whose data is involved.",
        ],
        points: [
          "Human-centred: AI supports human learning and judgement; it never replaces them where a decision affects a person.",
          "Transparent: AI use is disclosed, by learners, by educators and by the Academy itself.",
          "Accountable: the person who submits or publishes work is responsible for all of it, including what an AI produced.",
          "Fair: AI is not used in ways that disadvantage learners because of language, disability, location or background.",
          "Private and secure: personal and confidential information is not put into AI tools that are not approved for it.",
          "AI-literate: the Academy teaches people to use AI critically, not only to use it.",
        ],
      },
      {
        id: "levels",
        title: "Permitted AI use in assessed work",
        body: ["Every assessment brief states one of three levels of AI use. Learners must follow the level stated."],
        table: {
          caption: "Levels of AI use in assessments",
          head: ["Level", "What it means", "Disclosure"],
          rows: [
            ["AI not permitted", "The work must be produced without generative AI. Ordinary spelling checkers and accessibility tools (such as screen readers or dictation) remain allowed.", "Integrity declaration only"],
            ["AI assisted", "AI may be used for the tasks the brief lists, for example brainstorming, planning, language editing or feedback on a draft. The analysis, argument and conclusions must be the learner's own.", "An AI-use statement with the submission"],
            ["AI integrated", "Using AI is part of the task, for example evaluating, prompting or critiquing an AI system's output.", "An AI-use statement and, where the brief asks, the prompts and outputs used"],
          ],
        },
        after: [
          "If a brief is silent, AI assisted applies to learning activities and practice work, and AI not permitted applies to assessments that lead to a certificate. Learners who need AI-based assistive technology as a reasonable adjustment may use it whatever the level.",
        ],
      },
      {
        id: "disclosure",
        title: "How to disclose AI use",
        points: [
          "Name the tool and version, and the date you used it.",
          "Say what you used it for and which parts of the work it affected.",
          "Keep your prompts and the outputs you relied on, and provide them if asked.",
          "Cite AI output only as a record of what a tool produced, following the citation style in use. AI is not a source of facts: verify every claim against a reliable source and cite that source.",
        ],
      },
      {
        id: "prohibited",
        title: "Never permitted",
        points: [
          "Submitting AI-generated work as your own without the disclosure the assessment requires.",
          "Using AI to invent or alter data, results, sources, citations or quotations.",
          "Using AI to impersonate another person, or to create a likeness, voice or image of a real person without their consent.",
          "Entering other people's personal data, confidential information, unpublished manuscripts or assessment questions into AI tools not approved for that use.",
          "Using AI to get around the security of an assessment.",
          "Listing an AI tool as an author or co-author.",
        ],
      },
      {
        id: "educators",
        title: "Instructors and contributors",
        points: [
          "AI may be used to help develop course materials, provided a qualified person reviews every AI-assisted element for accuracy, bias, currency and copyright before publication.",
          "Each course and resource carries an AI-use statement describing how AI was used in making it.",
          "Synthetic images, audio and video are labelled as AI-generated.",
          "Assessors may use AI only as the assessment's design allows. Marks and feedback that count towards a result are decided by the assessor, never delegated to an AI system.",
        ],
      },
      {
        id: "academy-use",
        title: "The Academy's own use of AI",
        points: [
          "No decision with significant effects on a person (an assessment result, an integrity finding, an appeal, or issuing or revoking a credential) is taken solely by an automated system. A named human decides and can explain the decision.",
          "The Academy does not use emotion recognition or biometric categorisation of learners, and does not use AI to monitor learners' behaviour during assessments. Introducing any AI that assesses or monitors learners would first require a documented risk and impact assessment and a revision of this policy.",
          "AI-detection tools are not relied on as evidence of misconduct. Their known error rates, including against writers working in a second language, make them unsafe as proof.",
          "AI features in the Academy are labelled so learners know when they are interacting with AI.",
          "The Academy keeps an inventory of the AI systems it uses, with each system's purpose, owner, data use and risk assessment.",
          "Learner submissions and personal data are not used to train AI models, and AI providers are selected on terms that do not allow them to train on that data.",
        ],
      },
      {
        id: "literacy",
        title: "AI literacy",
        body: [
          "The Academy teaches critical AI literacy: how these systems work, where they fail, and how to use them ethically. The Center of Science, Technology & Innovation and the Center of Professional & Digital Development lead this work, and every instructor completes AI-literacy orientation before teaching.",
        ],
      },
      {
        id: "breaches",
        title: "Breaches",
        body: [
          "Breaches by learners are handled under the Academic Integrity Policy, and breaches by instructors and contributors under the Instructor and Contributor Policy. Because AI changes quickly, this policy is reviewed every six months.",
        ],
      },
    ],
    related: ["academic-integrity", "privacy-data-protection", "copyright-open-licensing", "instructors-contributors"],
  },

  /* ───────────────────────────── 3. Research and citation ───────────────────────────── */
  {
    slug: "research-citation",
    title: "Research and Citation Policy",
    short: "Research and Citation",
    icon: "citation",
    summary:
      "The research-integrity and citation standards for Academy materials and learner work: source quality, recognised citation styles, ethical research with people and data, and how errors are corrected.",
    appliesTo: ["Instructors", "Contributors", "Learners", "Academy staff"],
    reviewMonths: 12,
    contact: "integrity",
    contactLabel: "Report a citation or research concern",
    standards: [
      { name: "Singapore Statement on Research Integrity", source: "2nd World Conference on Research Integrity, 2010", use: "Honesty, accountability, professional courtesy and good stewardship in research." },
      { name: "European Code of Conduct for Research Integrity (revised)", source: "ALLEA, 2023", use: "The four principles of reliability, honesty, respect and accountability." },
      { name: "Declaration of Helsinki (2024 revision), Belmont Report and CIOMS International Ethical Guidelines", source: "World Medical Association, 2024; US National Commission, 1979; CIOMS, 2016", use: "Ethics of research involving human participants: consent, beneficence and justice." },
      { name: "FAIR Guiding Principles", source: "Wilkinson et al., Scientific Data, 2016", use: "Findable, accessible, interoperable and reusable research data." },
      { name: "ISO 690:2021, Guidelines for bibliographic references and citations", source: "ISO, 2021", use: "The essential elements every reference must contain." },
      { name: "Recommendations for the Conduct, Reporting, Editing and Publication of Scholarly Work", source: "International Committee of Medical Journal Editors (ICMJE)", use: "Authorship criteria and acknowledgement of contributions." },
      { name: "CRediT, Contributor Roles Taxonomy (ANSI/NISO Z39.104-2022)", source: "NISO, 2022", use: "Recording who did what in Academy materials." },
      { name: "Core Practices", source: "Committee on Publication Ethics (COPE)", use: "Handling corrections, retractions and concerns about published material." },
    ],
    sections: [
      {
        id: "purpose",
        title: "Purpose and scope",
        body: [
          "The Academy teaches research, so its own materials must model good research practice. This policy sets the standard of evidence and citation for everything the Academy publishes, the citation expectations for learners, and the ethical rules for any research carried out within Academy programs and laboratories.",
        ],
      },
      {
        id: "principles",
        title: "Principles",
        terms: [
          { term: "Reliability", meaning: "Claims rest on sound evidence and methods, and are no stronger than that evidence allows." },
          { term: "Honesty", meaning: "Sources, methods and limitations are reported fully and accurately." },
          { term: "Respect", meaning: "For research participants, colleagues, communities and the environment, and for other people's intellectual work." },
          { term: "Accountability", meaning: "Authors stand behind what they publish, and correct it openly when it is wrong." },
        ],
      },
      {
        id: "materials",
        title: "Citation standards for Academy materials",
        points: [
          "Every factual claim, statistic, figure, quotation and borrowed idea is attributed to its source.",
          "Primary and peer-reviewed sources are preferred. Secondary or grey literature is used knowingly and identified as such.",
          "References include a persistent identifier (a DOI or equivalent) where one exists. Web sources include an access date and, where the page may change, an archived copy.",
          "Before publication, references are checked against bibliographic databases such as Crossref and OpenAlex to confirm that each one exists and supports the claim made.",
          "Retracted work is not cited as valid evidence. It may be cited only to discuss the retraction, and is marked as retracted.",
          "Each course uses one citation style consistently, as set out below.",
        ],
      },
      {
        id: "styles",
        title: "Citation styles by Center",
        body: ["Each Center uses the established style of its discipline. Learners may use any recognised style consistently unless an assessment brief specifies one."],
        table: {
          caption: "Default citation style for each Center",
          head: ["Center", "Default style"],
          rows: [
            ["Research & Methodology", "APA 7th edition"],
            ["Academic Writing & Publishing", "APA 7th edition (all major styles are taught)"],
            ["Education & Teaching", "APA 7th edition"],
            ["Psychology & Behavioral Sciences", "APA 7th edition"],
            ["Business & Management", "APA 7th edition or Harvard"],
            ["Economics & Public Policy", "Chicago author-date (18th edition)"],
            ["Science, Technology & Innovation", "IEEE"],
            ["Social Sciences & Humanities", "Chicago notes and bibliography (18th edition) or MLA 9th edition"],
            ["Law & International Studies", "OSCOLA (4th edition) or The Bluebook (21st edition), by jurisdiction"],
            ["Professional & Digital Development", "APA 7th edition"],
          ],
        },
      },
      {
        id: "learners",
        title: "Learner work",
        points: [
          "Acknowledge every source you use, including ideas you paraphrase and help you received.",
          "Citation accuracy and the quality of sources are part of the marking criteria for written assessments.",
          "AI-generated text is not a source of facts. Disclose AI use as the Responsible AI Use Policy requires and cite the underlying sources you verified.",
          "Weak referencing is treated first as a learning need. Deliberate misrepresentation of sources is handled under the Academic Integrity Policy.",
        ],
      },
      {
        id: "human-participants",
        title: "Research involving people",
        points: [
          "Laboratory exercises and demonstrations use synthetic, openly licensed or properly anonymised data.",
          "A program project that collects data from people needs prior ethics approval from a recognised research ethics committee, normally at the learner's own institution. The Academy does not grant ethics approval.",
          "Participants give free and informed consent, may withdraw without penalty and have their data protected.",
          "Research with children or other vulnerable groups is not undertaken within Academy programs unless an ethics committee has specifically approved it.",
        ],
      },
      {
        id: "data",
        title: "Research data",
        points: [
          "Program projects that generate data include a short data management plan.",
          "Data and code published with Academy materials follow the FAIR principles and carry a clear licence.",
          "Personal data is anonymised or pseudonymised before it is shared, and never published without a lawful basis.",
        ],
      },
      {
        id: "authorship",
        title: "Authorship and acknowledgement",
        points: [
          "Each Academy course and resource credits its authors and reviewers, with their roles recorded using the CRediT taxonomy.",
          "Authorship requires a substantial intellectual contribution and accountability for the content. Other help is acknowledged.",
          "AI tools are never listed as authors.",
          "Competing interests that could affect the content are declared on the material.",
        ],
      },
      {
        id: "corrections",
        title: "Corrections and withdrawal",
        steps: [
          { title: "Report", text: "Anyone can report an error through the contact form. Reports are acknowledged within 5 working days." },
          { title: "Assess", text: "The Center reviews the report with the author and decides within 20 working days whether a correction is needed." },
          { title: "Correct", text: "Corrections are made openly, with a dated note in the material's change log. A significant error is also notified to learners currently enrolled." },
          { title: "Withdraw", text: "Material found to be seriously unreliable or in breach of this policy is withdrawn, with a notice explaining why." },
        ],
      },
    ],
    related: ["academic-integrity", "responsible-ai", "course-development-review", "copyright-open-licensing"],
  },

  /* ───────────────────────────── 4. Course development and review ───────────────────────────── */
  {
    slug: "course-development-review",
    title: "Course Development and Review Policy",
    short: "Course Development and Review",
    icon: "course",
    summary:
      "How Academy courses, masterclasses, resources, laboratories and programs are designed, peer-reviewed, approved, monitored, revised and retired, to an internationally benchmarked quality standard.",
    appliesTo: ["Center leads", "Instructors", "Contributors", "Reviewers", "Academy staff"],
    reviewMonths: 12,
    contact: "editorial",
    contactLabel: "Propose a course or give feedback",
    standards: [
      { name: "EPA-QAS-001 Academic Quality Assurance Standards, version 1.0.1", source: "Eleventh Press, 2026", use: "The Academy's own review standard: the course approval lifecycle, the 100-point scoring model and the ten critical gates every course must pass before enrolment opens." },
      { name: "Higher Education Rubric (7th edition)", source: "Quality Matters, 2023", use: "The eight review areas used for online courses: overview, outcomes, assessment, materials, activities and interaction, technology, learner support, and accessibility and usability." },
      { name: "ESG Standards 1.2 and 1.9", source: "ENQA, ESU, EUA and EURASHE, 2015", use: "Formal design and approval of programs, and ongoing monitoring and periodic review." },
      { name: "ISO 21001:2025, Educational organizations: management systems", source: "ISO, 2025", use: "A learner-focused, documented approach to designing and improving educational services." },
      { name: "ISO 29993:2017, Learning services outside formal education", source: "ISO, 2017", use: "Requirements for describing, delivering and evaluating non-formal learning services." },
      { name: "Universal Design for Learning Guidelines 3.0", source: "CAST, 2024", use: "Multiple means of engagement, representation, and action and expression." },
      { name: "Revised Taxonomy of Educational Objectives and constructive alignment", source: "Anderson & Krathwohl, 2001; Biggs", use: "Writing measurable learning outcomes and aligning activities and assessment with them." },
      { name: "Recommendation on Open Educational Resources", source: "UNESCO, 2019", use: "Quality, inclusive and openly licensed educational resources." },
      { name: "Four Levels of Training Evaluation", source: "Kirkpatrick", use: "Evaluating reaction, learning, behaviour and results." },
    ],
    sections: [
      {
        id: "purpose",
        title: "Purpose and scope",
        body: [
          "This policy makes sure that whatever a learner opens in any Center, whether a five-minute resource or a full professional program, has been designed deliberately, checked by someone other than its author, and kept up to date.",
          "It applies to all five learning formats. The level of scrutiny is proportionate to what is at stake: a program leading to a certificate receives more review than a downloadable worksheet.",
          "Courses are reviewed and approved under EPA-QAS-001, the Academy's Academic Quality Assurance Standards (version 1.0.1). This policy sets out the rules; EPA-QAS-001 sets out the review method, scoring, critical gates and evidence required. Where the two differ, the stricter requirement applies.",
        ],
      },
      {
        id: "principles",
        title: "Design principles",
        points: [
          "Learner-centred, with clear, measurable learning outcomes written with the revised taxonomy of educational objectives.",
          "Constructively aligned: activities and assessments are designed to develop and demonstrate the stated outcomes.",
          "Accessible and inclusive by design, following Universal Design for Learning and the Accessibility Policy.",
          "Globally relevant, with examples, cases and sources from more than one region wherever the subject allows.",
          "Evidence-based, accurate and current, cited to the Research and Citation Policy.",
          "Open by default, licensed under the Copyright and Open Licensing Policy.",
        ],
      },
      {
        id: "lifecycle",
        title: "Development lifecycle",
        steps: [
          { title: "Proposal", text: "The need, intended learners, scope, level and fit with the Center are set out and accepted by the Center lead." },
          { title: "Curriculum development", text: "Learning outcomes, an outcomes-to-module map, materials, activities, assessments, notional learning hours and references are prepared." },
          { title: "Subject-matter review", text: "An independent reviewer checks accuracy, evidence, sources, standards cited and disciplinary fit." },
          { title: "Instructional design review", text: "Constructive alignment, workload, sequencing, pedagogy and learner experience are checked." },
          { title: "Ethics, legal and accessibility review", text: "Safety, privacy, licensing and third-party clearance, AI transparency, inclusion, professional boundaries and accessibility are checked." },
          { title: "Assessment validation", text: "The assessment blueprint, rubrics, item quality, marking consistency and fairness are validated." },
          { title: "Pilot delivery", text: "New courses and programs are piloted with a small group of learners where possible, and revised before full release." },
          { title: "Final academic approval", text: "The course is scored against EPA-QAS-001, every critical gate is confirmed, and the Center lead and the Academy Academic Standards Office approve it and assign a version. Programs leading to a CPD certificate also meet the accrediting body's requirements. Enrolment opens only after this stage." },
          { title: "Release and monitoring", text: "Released with a version number, publication date, authors and reviewers, licence, and AI-use and accessibility statements; then monitored through learner feedback, completion and assessment data on the schedule below, and retired with notice when no longer current." },
        ],
      },
      {
        id: "specification",
        title: "Course specification",
        body: ["Every course and program is published with a specification that gives:"],
        points: [
          "Title, Center, format and level (foundation, intermediate or advanced).",
          "Intended learners and any prerequisites.",
          "Learning outcomes.",
          "Notional learning hours, and CPD hours where a certificate is offered.",
          "Assessment strategy and pass requirements.",
          "Materials, each with its licence.",
          "Accessibility statement and AI-use statement.",
          "Authors, reviewers, version and date of the next scheduled review.",
        ],
      },
      {
        id: "criteria",
        title: "Review criteria",
        table: {
          caption: "What reviewers check",
          head: ["Area", "The material must"],
          rows: [
            ["Accuracy and currency", "Be factually correct, current and appropriately cited"],
            ["Outcomes and alignment", "State measurable outcomes, with activities and assessment aligned to them"],
            ["Assessment", "Be valid, reliable and fair, with published criteria (see the Learner Assessment and Appeals Policy)"],
            ["Materials and activities", "Be varied, engaging and right for the level and the notional hours"],
            ["Accessibility", "Meet WCAG 2.2 Level AA and the Accessibility Policy's content requirements"],
            ["Inclusion", "Be free from bias and stereotyping, and relevant to learners in different regions"],
            ["Licensing", "Have every third-party element cleared and attributed"],
            ["Integrity", "State permitted help and AI use, and be designed to discourage misconduct"],
          ],
        },
      },
      {
        id: "peer-review",
        title: "Independent peer review",
        points: [
          "Every course, laboratory and program is reviewed by at least one qualified subject-matter reviewer who did not help create it and has no conflict of interest.",
          "Programs leading to a certificate are reviewed by two subject-matter reviewers and an instructional designer.",
          "Open Educational Resources and masterclass recordings receive a proportionate review of accuracy, accessibility and licensing.",
          "Reviewers' comments and the author's responses are kept with the course record.",
        ],
      },
      {
        id: "monitoring",
        title: "Monitoring and periodic review",
        table: {
          caption: "Review schedule",
          head: ["Format", "Annual check", "Full review"],
          rows: [
            ["Open Courses", "Feedback, completion and assessment data; links and references", "Every 3 years"],
            ["Open Masterclasses", "Feedback and currency", "Every 3 years, or the recording is archived"],
            ["Open Educational Resources", "Links, references and reported errors", "Every 3 years"],
            ["Practical Learning Laboratories", "Function, accessibility and reported errors", "Every 2 years"],
            ["Professional Development Programs", "Feedback, outcomes, assessment and appeals data", "Every 2 years"],
          ],
        },
        after: [
          "A review is also triggered immediately by a reported error, a change in law, standards or professional practice, an integrity concern, or a pattern of learner complaints.",
          "Learners are invited to give feedback at the end of every course and program, and their views are reported in the annual check.",
        ],
      },
      {
        id: "changes",
        title: "Versions and changes",
        points: [
          "Minor corrections are made at any time and recorded in the change log.",
          "Major revisions receive a new version number and go through quality review again.",
          "Learners working towards a certificate may finish on the version they started for at least 12 months after a major revision.",
          "Programs are retired with at least 90 days' notice to enrolled learners. Retired open resources stay available in an archive, marked as archived, where their licence allows.",
        ],
      },
    ],
    related: ["assessment-appeals", "accessibility", "research-citation", "instructors-contributors"],
  },

  /* ───────────────────────────── 5. Assessment and appeals ───────────────────────────── */
  {
    slug: "assessment-appeals",
    title: "Learner Assessment and Appeals Policy",
    short: "Learner Assessment and Appeals",
    icon: "appeals",
    summary:
      "How learners are assessed fairly and consistently, how adjustments and extenuating circumstances are handled, and the independent, time-limited route for appealing a result or decision.",
    appliesTo: ["Learners", "Instructors", "Assessors", "Academy staff"],
    reviewMonths: 12,
    contact: "general",
    contactLabel: "Submit an appeal or query a result",
    standards: [
      { name: "ESG Standard 1.3, Student-centred learning, teaching and assessment", source: "ENQA, ESU, EUA and EURASHE, 2015", use: "Published criteria, consistent marking, more than one examiner where possible, and a formal appeals procedure." },
      { name: "Standards for Educational and Psychological Testing", source: "AERA, APA and NCME, 2014", use: "Validity, reliability and fairness of assessment." },
      { name: "Good Practice Framework: handling complaints and academic appeals", source: "Office of the Independent Adjudicator for Higher Education (OIA, UK)", use: "Accessible, clear, proportionate, timely and independent appeals, with a final written outcome." },
      { name: "ISO 10002:2018, Guidelines for complaints handling", source: "ISO, 2018", use: "Visible, accessible, responsive and objective handling of complaints." },
      { name: "Convention on the Rights of Persons with Disabilities, Article 24", source: "United Nations, 2006", use: "Reasonable accommodation in education." },
      { name: "ISO 21001:2025, Educational organizations: management systems", source: "ISO, 2025", use: "Using assessment results, complaints and appeals to improve learning services." },
    ],
    sections: [
      {
        id: "principles",
        title: "Assessment principles",
        terms: [
          { term: "Valid", meaning: "Each assessment measures the learning outcomes it claims to measure." },
          { term: "Reliable", meaning: "Different assessors, or the same assessor at different times, reach the same result for the same work." },
          { term: "Fair and inclusive", meaning: "No learner is disadvantaged by anything unrelated to the outcomes, including disability, language or location." },
          { term: "Transparent", meaning: "Criteria, weighting, rules and pass requirements are published before the assessment begins." },
          { term: "Developmental", meaning: "Feedback helps the learner improve, and arrives in time to be used." },
        ],
      },
      {
        id: "types",
        title: "Types of assessment",
        table: {
          caption: "Assessment types",
          head: ["Type", "Purpose", "Counts towards"],
          rows: [
            ["Formative", "Practice and feedback: quizzes, self-checks, laboratory exercises", "Nothing; unlimited attempts"],
            ["Summative", "Confirms that a course's or program's outcomes have been met: assignments, projects, examinations", "Completion of the course or program"],
            ["Certificate assessment", "Confirms eligibility for an International CPD Accredited Certificate or a Program Completion Certificate", "The certificate"],
          ],
        },
      },
      {
        id: "briefs",
        title: "Assessment briefs",
        body: ["Every summative and certificate assessment has a published brief stating:"],
        points: [
          "The learning outcomes assessed and the marking criteria or rubric.",
          "The weighting of each part and the pass requirement.",
          "Permitted materials and help, and the level of AI use permitted.",
          "Length or time allowed, submission format and any deadline.",
          "The number of attempts allowed.",
        ],
      },
      {
        id: "marking",
        title: "Marking and moderation",
        points: [
          "Objective items (such as multiple choice) may be marked automatically. Their performance is analysed and faulty items are corrected or removed, with results adjusted in learners' favour.",
          "Written work, projects and other constructed responses are marked by a qualified human assessor against the published rubric, anonymously where practicable.",
          "Moderation: a second assessor reviews a sample of at least 10% of submissions (and at least five), plus every fail and every result within 5 percentage points of the pass mark.",
          "Results and feedback are released within 15 working days of submission.",
          "Each brief states its pass mark. For certificate assessments, the pass mark is never lower than 60%.",
        ],
      },
      {
        id: "attempts",
        title: "Attempts and resubmission",
        points: [
          "Learners have up to three attempts at each certificate assessment, without further charge.",
          "Where an attempt is affected by accepted extenuating circumstances, it does not count towards the limit.",
          "A learner who has used all attempts may restart the course or program after 3 months.",
        ],
      },
      {
        id: "adjustments",
        title: "Reasonable adjustments",
        body: [
          "Learners with a disability, long-term condition or other circumstance that affects assessment can ask for reasonable adjustments, ideally at least 10 working days before the assessment. Evidence requested is proportionate, and is handled as sensitive personal information under the Privacy and Data Protection Policy.",
        ],
        points: [
          "Extra time (typically 25% to 50%) or rest breaks.",
          "Alternative formats, and compatibility with screen readers and other assistive technology.",
          "Extended deadlines or an alternative assessment that tests the same outcomes.",
          "Use of assistive technology, including AI-based tools, whatever level of AI use the brief permits.",
        ],
      },
      {
        id: "circumstances",
        title: "Extenuating circumstances",
        body: [
          "Learners affected by illness, bereavement, caring responsibilities, a disaster, conflict, or a loss of power or internet access can ask for an extension or for an attempt to be discounted. Requests are decided within 5 working days. Circumstances do not change a mark; they give the learner a fair further opportunity.",
        ],
      },
      {
        id: "appeals",
        title: "Appealing a result or decision",
        body: ["A learner can appeal a result, an integrity finding or a decision about a certificate on any of these grounds:"],
        points: [
          "A procedural irregularity in the assessment or the decision.",
          "Bias, or a conflict of interest, on the part of an assessor or decision-maker.",
          "An administrative error, such as a mark recorded or calculated wrongly.",
          "Extenuating circumstances that affected performance, with a good reason they could not be raised earlier.",
        ],
        after: [
          "Disagreeing with the academic judgement of a qualified assessor is not, on its own, a ground for appeal.",
        ],
      },
      {
        id: "stages",
        title: "Appeal stages",
        steps: [
          { title: "Early resolution", text: "Raise the concern with the instructor or assessor within 10 working days of the result. Many issues, especially administrative errors, are resolved here." },
          { title: "Formal appeal", text: "Submit a formal appeal within 20 working days of the result (or of the early-resolution reply), stating the grounds and evidence. Someone independent of the original decision reviews it and gives a written outcome within 20 working days." },
          { title: "Final review", text: "If the learner is not satisfied, they may ask within 10 working days for a final review by an Academy Appeals Panel of three people, at least one of them from outside the Center. The panel decides within 30 working days." },
          { title: "Completion of procedures", text: "The learner receives a final written decision with reasons, confirming that the Academy's internal procedures are complete." },
        ],
        after: [
          "An appeal may be upheld (with a re-mark, a new attempt without penalty, or a corrected result), partly upheld, or not upheld. Learners may be accompanied or assisted by a person of their choice. Appealing never counts against a learner.",
          "For International CPD Accredited Certificates, a learner who remains dissatisfied may also use the accrediting body's own complaints procedure.",
        ],
      },
      {
        id: "complaints",
        title: "Complaints about service",
        body: [
          "Complaints that are not about an academic result, such as about access, communication or an instructor's conduct, use the contact form. They are acknowledged within 5 working days and answered within 20 working days.",
        ],
      },
      {
        id: "improvement",
        title: "Learning from appeals",
        body: [
          "The Academy Academic Standards Office reviews anonymised appeal and complaint data every year and uses it to improve assessment design, instructions and support.",
        ],
      },
    ],
    related: ["academic-integrity", "accessibility", "credential-verification", "course-development-review"],
  },

  /* ───────────────────────────── 6. Accessibility ───────────────────────────── */
  {
    slug: "accessibility",
    title: "Accessibility Policy",
    short: "Accessibility",
    icon: "accessibility",
    summary:
      "The Academy's commitment to learning that everyone can use: WCAG 2.2 AA as the baseline, content standards for every format, inclusive design, low-bandwidth access, and how to request an accessible format or report a barrier.",
    appliesTo: ["Academy staff", "Instructors", "Contributors", "Third-party suppliers"],
    reviewMonths: 12,
    contact: "accessibility",
    contactLabel: "Report a barrier or request a format",
    standards: [
      { name: "Web Content Accessibility Guidelines (WCAG) 2.2, Level AA", source: "W3C, 2023", use: "The technical baseline for every Academy page, course, laboratory and document." },
      { name: "Convention on the Rights of Persons with Disabilities, Articles 9 and 24", source: "United Nations, 2006", use: "Accessibility as a right, and inclusive education with reasonable accommodation." },
      { name: "EN 301 549, Accessibility requirements for ICT products and services", source: "ETSI, CEN and CENELEC", use: "Requirements for documents, software and non-web content." },
      { name: "European Accessibility Act, Directive (EU) 2019/882", source: "European Union; applies from June 28, 2025", use: "Accessibility of e-books and online services offered to people in the EU." },
      { name: "Magna Carta for Persons with Disability (Republic Act No. 7277, as amended)", source: "Republic of the Philippines", use: "Equal opportunity in education for persons with disability." },
      { name: "Marrakesh Treaty", source: "World Intellectual Property Organization (WIPO), 2013", use: "Providing accessible-format copies to people who are blind, visually impaired or otherwise print-disabled." },
      { name: "Universal Design for Learning Guidelines 3.0", source: "CAST, 2024", use: "Designing learning that works for the widest range of learners from the start." },
      { name: "PDF/UA (ISO 14289-1) and EPUB Accessibility 1.1", source: "ISO; W3C", use: "Accessible downloadable documents and e-books." },
    ],
    sections: [
      {
        id: "commitment",
        title: "Our commitment",
        body: [
          "An open academy is only open if everyone can use it. The Academy designs its pages, courses, laboratories and documents to meet WCAG 2.2 Level AA, and goes beyond technical conformance through inclusive design.",
          "Conformance is assessed by the Academy itself and described on the site's Accessibility page. It is not a certification: no body certifies WCAG conformance.",
        ],
      },
      {
        id: "content",
        title: "Content requirements by format",
        table: {
          caption: "Minimum accessibility requirements",
          head: ["Content", "Requirement"],
          rows: [
            ["Video", "Accurate, human-checked captions; a transcript; audio description where visual information is essential to understanding"],
            ["Audio", "A full transcript"],
            ["Live masterclasses", "Live captions where available; the recording captioned within 10 working days"],
            ["Images and diagrams", "Text alternatives, with long descriptions for complex figures, charts and maps"],
            ["Documents and resources", "Tagged, accessible PDF (PDF/UA) or an accessible HTML or EPUB alternative"],
            ["Mathematics and notation", "MathML or another format screen readers can interpret"],
            ["Laboratories and tools", "Fully keyboard operable, labelled for screen readers, with no unadjustable time limits and no reliance on colour or motion alone"],
            ["Text and colour", "Contrast of at least 4.5:1 for normal text; colour never the only way information is conveyed"],
          ],
        },
      },
      {
        id: "inclusive",
        title: "Inclusive design",
        points: [
          "Universal Design for Learning: several ways to engage, to take in information and to demonstrate learning.",
          "Plain language, defined terms, and summaries of long or complex content.",
          "Content that works with browser zoom, text resizing and high-contrast modes.",
          "The site interface is available in English, Spanish, French, Filipino and Simplified Chinese.",
          "Examples and images that represent learners of different backgrounds, abilities and regions.",
        ],
      },
      {
        id: "bandwidth",
        title: "Access on any connection or device",
        points: [
          "Every page and course works on a mobile phone.",
          "Resources are downloadable for offline use, and video is accompanied by a transcript for learners on limited data.",
          "Pages are kept light so that they load on slow connections.",
        ],
      },
      {
        id: "assessment",
        title: "Accessible assessment",
        body: [
          "Assessments are designed to be accessible from the start. Learners who need more can ask for reasonable adjustments under the Learner Assessment and Appeals Policy.",
        ],
      },
      {
        id: "testing",
        title: "Testing and assurance",
        points: [
          "An automated accessibility scan against the WCAG A and AA rules runs on every change to the site.",
          "New courses and laboratories are also tested by hand before publication: keyboard-only use, a screen reader, zoom to 400% and reflow.",
          "Accessibility is part of every quality review under the Course Development and Review Policy.",
          "The Academy's content and tools are audited at least once a year.",
        ],
      },
      {
        id: "third-party",
        title: "Third-party content and tools",
        body: [
          "Accessibility is a requirement when the Academy chooses external tools, platforms or content, and suppliers are asked for an accessibility conformance report. Where third-party material cannot be made accessible, the Academy provides an equivalent alternative.",
        ],
      },
      {
        id: "requests",
        title: "Requesting an accessible format",
        body: [
          "Learners can ask for any Academy material in an alternative format, such as large print, a screen-reader-friendly document, braille-ready files or a transcript. Requests are answered within 10 working days and there is no charge.",
        ],
      },
      {
        id: "barriers",
        title: "Reporting a barrier",
        steps: [
          { title: "Report", text: "Use the contact form (Accessibility topic) to say what you were trying to do, where, and what got in the way." },
          { title: "Acknowledge", text: "We acknowledge the report within 5 working days and, where we can, provide the content another way straight away." },
          { title: "Fix", text: "We fix the barrier or explain when it will be fixed, and track it until it is resolved." },
          { title: "Escalate", text: "If you are not satisfied with the response, you can raise it as a complaint under the Learner Assessment and Appeals Policy." },
        ],
      },
    ],
    related: ["assessment-appeals", "course-development-review", "copyright-open-licensing", "privacy-data-protection"],
  },

  /* ───────────────────────────── 7. Copyright and open licensing ───────────────────────────── */
  {
    slug: "copyright-open-licensing",
    title: "Copyright and Open Licensing Policy",
    short: "Copyright and Open Licensing",
    icon: "copyright",
    summary:
      "Who owns Academy materials, the open licences they are released under, how third-party material is used lawfully, learners' rights in their own work, and how to raise a copyright concern.",
    appliesTo: ["Instructors", "Contributors", "Learners", "Academy staff", "Anyone reusing Academy materials"],
    reviewMonths: 12,
    contact: "permissions",
    contactLabel: "Ask about permissions or report infringement",
    standards: [
      { name: "Berne Convention for the Protection of Literary and Artistic Works", source: "WIPO, 1886 (Paris Act, 1971)", use: "The international basis of copyright, including moral rights of attribution and integrity." },
      { name: "WIPO Copyright Treaty and Marrakesh Treaty", source: "WIPO, 1996 and 2013", use: "Copyright in the digital environment, and accessible-format copies." },
      { name: "Intellectual Property Code of the Philippines (Republic Act No. 8293, as amended)", source: "Republic of the Philippines", use: "Copyright, limitations for education and fair use under the law of the Academy's home jurisdiction." },
      { name: "Creative Commons licences 4.0 and CC0 1.0", source: "Creative Commons", use: "The open licences applied to Academy materials." },
      { name: "Recommendation on Open Educational Resources", source: "UNESCO, 2019", use: "Openly licensed resources that anyone can reuse, adapt and redistribute." },
      { name: "Cape Town Open Education Declaration and Paris OER Declaration", source: "2007 and UNESCO, 2012", use: "Commitments to open educational practice." },
      { name: "Budapest Open Access Initiative", source: "BOAI, 2002 (BOAI20, 2022)", use: "Free, immediate online access to research and scholarship." },
      { name: "Directive on Copyright in the Digital Single Market, Directive (EU) 2019/790", source: "European Union, 2019", use: "Text and data mining permissions and reservations (Articles 3 and 4)." },
    ],
    sections: [
      {
        id: "purpose",
        title: "Purpose and scope",
        body: [
          "The Academy's mission depends on materials that people are free to use, adapt and share. This policy makes that freedom clear and lawful: it sets the licences Academy materials carry, who owns what, how third-party material is used, and how rights holders and learners are protected.",
        ],
      },
      {
        id: "licences",
        title: "Default licences",
        table: {
          caption: "Licences applied to Academy materials",
          head: ["Material", "Default licence"],
          rows: [
            ["Open Courses (text, slides, activities)", "Creative Commons Attribution 4.0 (CC BY 4.0)"],
            ["Open Educational Resources (textbooks, manuals, guides, worksheets, templates)", "CC BY 4.0"],
            ["Open Masterclass recordings", "CC BY 4.0, or CC BY-NC-ND 4.0 where the speaker chooses it in their agreement; the licence is shown on the recording"],
            ["Practical Learning Laboratories", "Content under CC BY 4.0; source code under the MIT License"],
            ["Datasets created by the Academy", "CC0 1.0 or CC BY 4.0, stated with the dataset"],
            ["Premium Professional Development Program materials", "All rights reserved; a personal, non-transferable licence to use them for your own learning"],
            ["Assessment questions, question banks and answer keys", "All rights reserved and confidential, to protect the integrity of assessment"],
            ["Names, logos, trademarks and certificate designs", "Not covered by any open licence"],
            ["Third-party material", "Its own licence, marked where it appears"],
          ],
        },
        after: [
          "The licence that applies is always shown on the material itself. Where it differs from the default above, the material's own statement prevails.",
        ],
      },
      {
        id: "ownership",
        title: "Who owns what",
        terms: [
          { term: "Contributors", meaning: "Instructors and contributors keep the copyright in work they create for the Academy. They grant the Academy a non-exclusive, worldwide, royalty-free licence to publish, adapt and distribute it, and agree to its release under the applicable open licence, as set out in their contributor agreement." },
          { term: "Academy staff", meaning: "Work created by Academy staff in the course of their duties belongs to Eleventh Press International Publishing and is released under the applicable open licence." },
          { term: "Learners", meaning: "Learners own the copyright in the work they submit. They grant the Academy only a limited licence to assess it, check it for similarity, keep it for moderation, appeals and records, and show it to accrediting bodies where a certificate requires. Learner work is never published or used for promotion without the learner's separate, explicit consent." },
        ],
      },
      {
        id: "third-party",
        title: "Using third-party material",
        body: ["Academy materials use third-party content only on one of these bases, considered in this order:"],
        steps: [
          { title: "Open licence", text: "The material is openly licensed on terms compatible with the Academy material's own licence." },
          { title: "Public domain", text: "The material is in the public domain in the Philippines and in the main countries where it will be used." },
          { title: "Permission", text: "The rights holder has given written permission that covers the intended use." },
          { title: "Exception", text: "A statutory exception such as fair use or fair dealing clearly applies. The assessment is documented, and the use is limited to what the purpose requires." },
        ],
        after: [
          "If none of these applies, the material is not used. Licence compatibility is checked: for example, ShareAlike material makes any adaptation ShareAlike, and NonCommercial material is never used in premium programs.",
        ],
      },
      {
        id: "attribution",
        title: "Attribution",
        points: [
          "Every reused work is attributed with its title, author, source and licence, with links where possible.",
          "To reuse Academy material, credit it as follows: “[Title] by [author(s)], Eleventh Press International Open Learning Resource Center, licensed under [licence], [link].”",
          "Adaptations must say that changes were made, and must not suggest that the Academy endorses the adaptation.",
        ],
      },
      {
        id: "reuse",
        title: "Your rights to reuse",
        body: [
          "Under CC BY 4.0, anyone may copy, redistribute, translate, adapt and build on Academy materials, for any purpose including commercial use, provided they give appropriate credit, link to the licence and indicate changes. Institutions are encouraged to adapt Academy resources for their own learners.",
        ],
      },
      {
        id: "tdm",
        title: "Text and data mining and AI",
        points: [
          "Openly licensed Academy materials may be mined and analysed within the terms of their licence.",
          "For premium materials and assessment content, the Academy expressly reserves text and data mining rights, including for training AI models, in the sense of Article 4 of Directive (EU) 2019/790.",
          "AI-assisted materials are checked for infringing reproduction before publication, as the Responsible AI Use Policy requires.",
        ],
      },
      {
        id: "takedown",
        title: "Raising a copyright concern",
        steps: [
          { title: "Notice", text: "Rights holders contact the Academy (Permissions topic), identifying the work, the material concerned and the basis of their claim." },
          { title: "Acknowledge", text: "The notice is acknowledged within 5 working days. Where the claim is credible, the material is disabled while it is reviewed." },
          { title: "Respond", text: "The contributor responsible is told and may respond with evidence of permission or a lawful basis." },
          { title: "Decide", text: "The Academy decides within 20 working days and restores, corrects, re-licenses or removes the material, telling both parties why." },
        ],
      },
    ],
    related: ["research-citation", "instructors-contributors", "responsible-ai", "course-development-review"],
  },

  /* ───────────────────────────── 8. Privacy and data protection ───────────────────────────── */
  {
    slug: "privacy-data-protection",
    title: "Privacy and Data Protection Policy",
    short: "Privacy and Data Protection",
    icon: "privacy",
    summary:
      "How the Academy handles learners' personal data, including learning activity, assessment, accessibility and certificate records: why it is collected, the legal basis, how long it is kept, who sees it, and learners' rights.",
    appliesTo: ["Learners", "Instructors", "Contributors", "Assessors", "Academy staff and suppliers"],
    reviewMonths: 12,
    contact: "privacy",
    contactLabel: "Make a privacy request",
    standards: [
      { name: "Data Privacy Act of 2012 (Republic Act No. 10173) and its Implementing Rules", source: "Republic of the Philippines; National Privacy Commission, 2016", use: "Transparency, legitimate purpose and proportionality; data subject rights; breach notification; the law of the Academy's home jurisdiction." },
      { name: "General Data Protection Regulation, Regulation (EU) 2016/679, and UK GDPR", source: "European Union, 2016; United Kingdom", use: "Data protection principles, legal bases, rights, international transfers and limits on automated decisions." },
      { name: "California Consumer Privacy Act, as amended by the California Privacy Rights Act", source: "State of California", use: "Rights of California residents, and no selling or sharing of personal information." },
      { name: "Children's Online Privacy Protection Act (COPPA)", source: "United States", use: "No collection of personal data from children under 13 without verifiable parental consent." },
      { name: "Convention 108+ and the OECD Privacy Guidelines", source: "Council of Europe, 2018; OECD, 2013", use: "Internationally recognised privacy principles." },
      { name: "ISO/IEC 27001:2022 and ISO/IEC 27701:2019", source: "ISO/IEC", use: "Reference frameworks for information-security and privacy management." },
      { name: "Code of Practice for Learning Analytics", source: "Jisc, UK", use: "Responsible, transparent and learner-centred use of learning data." },
    ],
    sections: [
      {
        id: "relationship",
        title: "How this policy relates to the site's Privacy Policy",
        body: [
          "The site's Privacy Policy covers everyone who uses Eleventh Press: the data controller, cookies, security, sharing and how to exercise your rights. This policy adds the rules for data that arises from learning: enrolment, progress, assessment, adjustments, integrity and appeal cases, and certificates. Where the two differ, the one that gives you stronger protection applies.",
        ],
      },
      {
        id: "principles",
        title: "Principles",
        points: [
          "Lawful, fair and transparent: learners are told what is collected and why, in plain language, before it is collected.",
          "Purpose-limited: learning data is used to provide and improve learning, never for advertising, and is never sold.",
          "Minimal: only what is needed for the purpose is collected.",
          "Accurate: learners can see and correct their own data.",
          "Time-limited: data is kept only as long as the schedule below allows.",
          "Secure and confidential: access is limited to people who need it for their role.",
          "Accountable: the Academy can show how it meets these principles.",
        ],
      },
      {
        id: "data",
        title: "What we process, why and for how long",
        table: {
          caption: "Academy personal data",
          head: ["Data", "Purpose", "Legal basis", "Kept for"],
          rows: [
            ["Account details: name, email address, country", "Providing your account and learning", "Contract", "While your account is open"],
            ["Learning activity: enrolments, progress, practice attempts", "Delivering courses and showing your progress", "Contract", "While your account is open; deleted with it"],
            ["Assessment submissions, marks and feedback", "Assessment, moderation and appeals", "Contract; legitimate interests", "2 years after the result or the end of any appeal, then deleted"],
            ["Certificate records: name, credential, dates, serial number, content hash", "Issuing certificates and letting others verify them", "Contract; legitimate interests", "For the life of the credential, so it can still be verified (see below)"],
            ["Accessibility and adjustment requests, which may include health information", "Providing reasonable adjustments", "Explicit consent", "12 months after the adjustment ends, unless renewed"],
            ["Integrity and appeal case files", "Handling concerns and appeals fairly", "Legitimate interests; legal claims", "5 years after the case closes"],
            ["Payments for certificates and premium programs", "Billing, tax and audit", "Contract; legal obligation", "As long as tax and accounting law requires"],
            ["Live masterclass participation, including voice or video if you switch them on", "Running and recording sessions", "Consent", "As long as the recording is published; you can choose not to appear"],
          ],
        },
      },
      {
        id: "certificates",
        title: "Certificate records",
        body: [
          "Certificates are designed to be verified by employers and institutions, sometimes years later. When you close your account, the minimal record needed to verify a certificate you have been issued (name, credential, dates, serial number and content hash) is kept so that it remains verifiable. You can ask for a certificate to be withdrawn; the verification record will then say that it was withdrawn at the holder's request and will show no further detail.",
        ],
      },
      {
        id: "analytics",
        title: "Learning analytics",
        points: [
          "Learning data is analysed to improve courses and to support learners, mostly in aggregate.",
          "Learners can see the data held about their own learning.",
          "No decision with significant effects on a learner is made solely by automated means.",
          "Learning data is not used for advertising or sold to anyone.",
        ],
      },
      {
        id: "sharing",
        title: "Who we share data with",
        points: [
          "Service providers (hosting, email, payments) who process data only on the Academy's instructions, under contract.",
          "The accrediting body for International CPD Accredited Certificates: only the details needed to accredit the certificate, and only when you request one. This is explained before you pay.",
          "Your institution, if you enrol through it: only the progress and results data stated when you enrol.",
          "Anyone verifying a certificate: only what is printed on the certificate.",
          "Authorities, where the law requires it.",
        ],
      },
      {
        id: "children",
        title: "Age requirements",
        body: [
          "Academy accounts are for people aged 16 and over. Learners aged 13 to 15 may take part only with consent from a parent or guardian, or through a school that has an agreement with the Academy. The Academy does not knowingly collect personal data from children under 13.",
        ],
      },
      {
        id: "transfers",
        title: "International transfers and security",
        points: [
          "The Academy serves learners worldwide. When data is transferred across borders, it remains protected by contractual safeguards such as standard contractual clauses, or another safeguard the law recognises.",
          "Data is encrypted in transit, access is role-based and logged, and two-factor sign-in is available.",
          "A personal-data breach likely to cause harm is reported to the National Privacy Commission, and to other regulators where required, within 72 hours of discovery. Affected people are told without undue delay.",
          "A privacy impact assessment is carried out before any new feature that processes learning data in a new way, including any use of AI.",
        ],
      },
      {
        id: "rights",
        title: "Your rights",
        body: [
          "You have the right to be informed, to access your data, to correct it, to have it erased, to object to processing, to data portability, to withdraw consent at any time, and to complain to the National Privacy Commission or the data protection authority where you live. Most account data can be exported or deleted yourself from your profile. Other requests are answered within 30 days.",
        ],
      },
    ],
    related: ["credential-verification", "responsible-ai", "assessment-appeals", "accessibility"],
  },

  /* ───────────────────────────── 9. Instructors and contributors ───────────────────────────── */
  {
    slug: "instructors-contributors",
    title: "Instructor and Contributor Policy",
    short: "Instructors and Contributors",
    icon: "instructor",
    summary:
      "Who may teach or create for the Academy, how they are selected and verified, the agreement and code of conduct they work under, conflicts of interest, credit, development, and how concerns are handled.",
    appliesTo: ["Instructors", "Contributors", "Reviewers", "Assessors", "Guest speakers", "Center leads"],
    reviewMonths: 12,
    contact: "editorial",
    contactLabel: "Apply to teach or contribute",
    standards: [
      { name: "Professional Standards Framework for teaching and supporting learning in higher education (PSF 2023)", source: "Advance HE, UK, 2023", use: "The dimensions of effective teaching practice expected of Academy instructors." },
      { name: "ICT Competency Framework for Teachers (version 3) and AI Competency Framework for Teachers", source: "UNESCO, 2018 and 2024", use: "The digital and AI competencies instructors need to teach online." },
      { name: "ISO 29993:2017, Learning services outside formal education", source: "ISO, 2017", use: "Competence of the people who design and deliver learning services." },
      { name: "Recommendations on disclosure of interests", source: "International Committee of Medical Journal Editors (ICMJE)", use: "Declaring financial and non-financial interests." },
      { name: "Core Practices", source: "Committee on Publication Ethics (COPE)", use: "Authorship, conflicts of interest and handling concerns about contributors." },
      { name: "CRediT, Contributor Roles Taxonomy (ANSI/NISO Z39.104-2022)", source: "NISO, 2022", use: "Crediting each contributor's role." },
    ],
    sections: [
      {
        id: "roles",
        title: "Roles",
        terms: [
          { term: "Center lead", meaning: "Responsible for a Center's portfolio, its quality and the people who teach and create for it." },
          { term: "Instructor", meaning: "Designs or leads a course, masterclass or program, and supports learners." },
          { term: "Contributor", meaning: "Writes or produces a resource, laboratory, module or other material." },
          { term: "Reviewer", meaning: "Independently reviews materials under the Course Development and Review Policy." },
          { term: "Assessor", meaning: "Marks and moderates assessments under the Learner Assessment and Appeals Policy." },
          { term: "Guest speaker", meaning: "Presents a single masterclass or session." },
        ],
      },
      {
        id: "eligibility",
        title: "Eligibility and selection",
        points: [
          "Instructors and contributors normally hold a postgraduate qualification or recognised professional standing in their field, and have teaching, research or professional experience relevant to what they create.",
          "Selection is through open calls and invitations, and is decided on merit by the Center lead with at least one other person.",
          "Qualifications and identity are verified, ORCID iDs are recorded where the person has one, and references may be taken.",
          "The Academy seeks instructors from many countries, institutions and backgrounds, and does not discriminate on any ground unrelated to the role.",
        ],
      },
      {
        id: "agreement",
        title: "Contributor agreement",
        body: ["Work starts only after a written agreement that sets out:"],
        points: [
          "The scope of the work, deliverables and timeline.",
          "Copyright and licensing, under the Copyright and Open Licensing Policy.",
          "Any fee or honorarium, and how and when it is paid.",
          "How the person will be credited.",
          "Obligations on confidentiality (especially assessment content) and data protection.",
          "Agreement to follow the Academy's policies, including AI disclosure and conflicts of interest.",
        ],
      },
      {
        id: "conduct",
        title: "Code of conduct",
        points: [
          "Teach accurately, with balance, and cite sources to the Research and Citation Policy.",
          "Treat every learner with respect. Harassment, discrimination, bullying and exploitation are not tolerated in any Academy space.",
          "Do not promote your own or others' commercial products or services in Academy materials, except where clearly relevant and disclosed.",
          "Keep professional boundaries: no personal or financial relationship with a learner you assess, and no requests to learners for payment or private work.",
          "Protect learners' personal data and use it only for the role.",
          "Keep assessment content confidential.",
          "Follow the Academic Integrity, Responsible AI Use and Accessibility policies in everything you create.",
          "Reply to learner questions in a program within 5 working days.",
        ],
      },
      {
        id: "interests",
        title: "Conflicts of interest",
        body: [
          "Instructors, contributors, reviewers and assessors declare any financial, professional or personal interest that could affect, or appear to affect, their work for the Academy, both when they join and whenever their interests change. Declared interests relevant to a course are shown on it.",
          "No one reviews material they helped create, assesses a learner with whom they have a personal or professional relationship, or decides an appeal or integrity case in which they were involved.",
        ],
      },
      {
        id: "development",
        title: "Onboarding and professional development",
        points: [
          "Every new instructor and contributor completes an Academy orientation covering these policies, accessible and inclusive design, assessment, and AI literacy.",
          "Instructors take part in at least one Academy professional development activity each year.",
          "Masterclasses and courses are peer-observed or reviewed, and instructors receive learner feedback on their work.",
        ],
      },
      {
        id: "credit",
        title: "Credit and recognition",
        points: [
          "Authors, instructors and reviewers are named on the materials they worked on, with their roles recorded using CRediT.",
          "Contributors may have a public profile linked to their ORCID iD.",
          "A contributor may ask for their name to be removed from a later version that has been substantially changed by others.",
        ],
      },
      {
        id: "concerns",
        title: "Handling concerns",
        steps: [
          { title: "Raise", text: "Concerns about an instructor or contributor can be raised by learners, colleagues or staff through the contact form." },
          { title: "Review", text: "The Center lead, or the Academy Academic Standards Office if the Center lead is involved, reviews the concern and tells the person concerned." },
          { title: "Respond", text: "The person has 10 working days to respond before any decision is made, except where immediate action is needed to protect learners." },
          { title: "Outcome", text: "Outcomes range from guidance and further training to suspension, ending the relationship, and correcting or withdrawing materials. Reasons are given in writing, and the decision can be reviewed by the Academy Academic Standards Office." },
        ],
      },
      {
        id: "ending",
        title: "When a relationship ends",
        body: [
          "Published materials stay available under their licence and keep the contributor's credit. Any learner data and confidential assessment material the person held is returned or securely deleted.",
        ],
      },
    ],
    related: ["course-development-review", "copyright-open-licensing", "academic-integrity", "responsible-ai"],
  },

  /* ───────────────────────────── 10. Credential verification ───────────────────────────── */
  {
    slug: "credential-verification",
    title: "Credential Verification Policy",
    short: "Credential Verification",
    icon: "credential",
    summary:
      "What Academy certificates certify and what they do not, the requirements for issuing one, how anyone can verify a certificate independently, and how corrections, revocation and fraud are handled.",
    appliesTo: ["Learners", "Employers and other verifiers", "Assessors", "Academy staff"],
    reviewMonths: 12,
    contact: "integrity",
    contactLabel: "Ask about a credential or report fraud",
    standards: [
      { name: "Verifiable Credentials Data Model v2.0", source: "W3C Recommendation, 2025", use: "The target format for portable, cryptographically verifiable digital credentials." },
      { name: "Open Badges 3.0 and Comprehensive Learner Record 2.0", source: "1EdTech, 2024", use: "Interoperable digital badges and records of learning achievements." },
      { name: "Council Recommendation on a European approach to micro-credentials", source: "Council of the European Union, 2022", use: "The information every credential should state: learner, title, issuer, date, outcomes, workload, assessment and quality assurance." },
      { name: "Europass Digital Credentials Infrastructure and the European Learning Model", source: "European Commission", use: "Describing learning achievements in a standard, machine-readable way." },
      { name: "Global Convention on the Recognition of Qualifications concerning Higher Education", source: "UNESCO, 2019", use: "Transparent, fair information that helps others recognise learning." },
      { name: "Groningen Declaration on digital student data portability", source: "Groningen Declaration Network, 2012", use: "Learners' ownership of their records and their portability across borders." },
      { name: "Philippine Qualifications Framework (Republic Act No. 10968)", source: "Republic of the Philippines, 2018", use: "Stating clearly that Academy certificates are not national qualifications." },
    ],
    sections: [
      {
        id: "purpose",
        title: "Purpose and scope",
        body: [
          "A certificate is only useful if the people it is shown to can trust it. This policy defines the credentials the Academy issues, what they state, how they are issued, and how anyone can confirm that one is genuine and unaltered.",
          "It covers certificates issued by the Academy. Other certificates issued by Eleventh Press, such as those for peer reviewers, have their own rules but are verified in the same way.",
        ],
      },
      {
        id: "types",
        title: "Credentials the Academy issues",
        table: {
          caption: "Academy credentials",
          head: ["Credential", "Issued for", "Requirements"],
          rows: [
            ["International CPD Accredited Certificate", "Open Courses, Open Masterclasses and Professional Development Programs where one is offered (optional, paid)", "All required learning completed, the certificate assessment passed, and the fee paid"],
            ["Program Completion Certificate", "Professional Development Programs where the program states one is awarded", "All modules, assessments and projects of the program passed"],
          ],
        },
      },
      {
        id: "status",
        title: "What a certificate does and does not certify",
        points: [
          "A certificate confirms that the named person completed the stated learning and, where stated, passed its assessment, on the date shown.",
          "CPD hours on a certificate reflect the learning time assessed for the activity and recognised by the accrediting body named on the certificate.",
          "Academy certificates are not academic degrees, and are not qualifications on the Philippine Qualifications Framework or any other national qualifications framework, unless a certificate expressly states otherwise.",
          "Employers, institutions and professional bodies decide for themselves how to recognise a certificate. Accurate, verifiable information is provided to help them.",
        ],
      },
      {
        id: "issuing",
        title: "Issuing a certificate",
        points: [
          "The learner's name appears as they entered it in their account, which should match their legal name or the name on an official identity document. Identity checks may be required for programs.",
          "The learner has completed every required component and passed the assessment under the Learner Assessment and Appeals Policy, and has made the integrity declaration.",
          "Certificates are issued within 10 working days of all requirements being met.",
        ],
      },
      {
        id: "contents",
        title: "What every certificate states",
        table: {
          caption: "Certificate information",
          head: ["Information", "Purpose"],
          rows: [
            ["Recipient's full name", "Identifies the holder"],
            ["Credential title, Center and format", "Identifies what was completed"],
            ["Completion and issue dates", "Shows when"],
            ["CPD hours and accrediting body (CPD certificates)", "Shows the recognised learning time and who accredits it"],
            ["Issuer", "Eleventh Press International Open Learning Resource Center"],
            ["Unique serial number", "Identifies the record"],
            ["Content hash", "Fingerprint used to detect alteration"],
            ["Verification link and QR code", "Lets anyone check the certificate in one step"],
          ],
        },
      },
      {
        id: "verification",
        title: "How verification works",
        points: [
          "Every certificate links to a public verification page. Anyone can open it from the printed link or QR code, without an account and without charge.",
          "Each time the page is opened, the certificate's content hash is recomputed from the record the Academy holds and compared with the hash printed on the certificate. Any change to the name, title, dates or other sealed details shows as a mismatch.",
          "The verification page offers a downloadable verification report and a machine-readable result for systems that check credentials automatically.",
          "Verification relies on the Academy's own records. It shows tampering; it is not anchored on a blockchain, and the Academy does not describe it that way.",
        ],
      },
      {
        id: "formats",
        title: "Digital credential formats",
        body: [
          "Today, Academy certificates are issued as PDF documents with a hosted verification page. The Academy has adopted W3C Verifiable Credentials 2.0 and Open Badges 3.0 as the target formats for portable digital credentials, so that learners can hold their achievements in a digital wallet and share them without depending on the Academy's website. This policy will be updated when those formats are issued.",
        ],
      },
      {
        id: "corrections",
        title: "Corrections and reissue",
        body: [
          "A learner can ask for a certificate to be corrected, for example after a change of name or to fix an error, providing evidence where needed. The corrected certificate keeps its serial number, and its verification record shows when it was reissued.",
        ],
      },
      {
        id: "revocation",
        title: "Revocation",
        body: ["A certificate may be revoked if:"],
        points: [
          "It was issued in error.",
          "It was obtained through academic misconduct or credential fraud, as found under the Academic Integrity Policy.",
          "It was obtained through fraudulent payment.",
        ],
        after: [
          "Except where it was issued in simple error and is reissued correctly, the holder is told the reason and given 10 working days to respond before a decision, and may appeal under the Learner Assessment and Appeals Policy. Once revoked, the verification record shows the certificate as revoked and the date. A revoked certificate must not be presented as valid.",
        ],
      },
      {
        id: "fraud",
        title: "Fraud and enquiries from verifiers",
        points: [
          "An altered or forged certificate will fail verification. Anyone who suspects fraud can report it through the contact form.",
          "Verifiers can contact the Academy with questions about a certificate. With the holder's consent where the law requires it, the Academy answers within 5 working days.",
          "The Academy may tell an organisation that a certificate presented to it is not genuine, and may report fraud to the authorities where the law requires or permits.",
        ],
      },
      {
        id: "records",
        title: "Records",
        body: [
          "Certificate records are kept for as long as the credential exists so that it remains verifiable, even if the holder closes their account, as described in the Privacy and Data Protection Policy.",
        ],
      },
    ],
    related: ["assessment-appeals", "academic-integrity", "privacy-data-protection", "research-citation"],
  },
];

export function getAcademyPolicy(slug: string | null | undefined): AcademyPolicy | undefined {
  return slug ? ACADEMY_POLICIES.find((p) => p.slug === slug) : undefined;
}

/** Path of the policies index or of one policy. */
export function academyPolicyPath(slug?: string | null): string {
  return slug ? `/academy/policies/${slug}` : "/academy/policies";
}

/** The official branded PDF edition of a policy. */
export function academyPolicyPdfPath(slug: string): string {
  return `${academyPolicyPath(slug)}/pdf`;
}

/** Plain-text description of a policy for metadata. */
export function academyPolicyDescription(p: AcademyPolicy): string {
  return `${p.summary} Part of the policy framework of the Eleventh Press International Open Learning Resource Center.`;
}

/** "December 2027": when a policy's next scheduled review falls. */
export function academyPolicyNextReview(p: AcademyPolicy): string {
  const d = new Date(`${ACADEMY_POLICY_FRAMEWORK.effectiveIso}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + p.reviewMonths);
  return d.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
}
