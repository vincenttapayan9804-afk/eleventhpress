/**
 * Public summaries of the adopted policies, shown on the Trust page.
 *
 * SAFETY RULES (enforced by policy-public-summaries.test.ts):
 *  - General wording only. No algorithms, key sizes, tool or supplier names,
 *    thresholds, lock-out counts, internal file paths, role names, target
 *    dates or known gaps. Those stay in the private policy texts.
 *  - Each commitment must already be true of the platform and already be
 *    stated on the Trust page, the privacy notice or another public page.
 *    Never a promise that depends on something still being built.
 *  - Texts are code, not database content: only a policy that is ADOPTED and
 *    public is shown, and editing a summary needs a reviewed change.
 */
export interface PolicySummary {
  /** What the policy does for authors, readers and institutions, shown first. */
  benefit: string;
  covers: string;
  commitments: string[];
}

export const POLICY_PUBLIC_SUMMARIES: Record<string, PolicySummary> = {
  "information-security": {
    benefit: "At {org}, your manuscripts, reviews and account are protected by clear rules with a named person responsible for them.",
    covers: "How we protect the manuscripts, reviews and accounts entrusted to the platform, and who is responsible for doing so.",
    commitments: ["Security and privacy policies are approved by the platform owner before they take effect.", "Each policy has a version and a review date, and is reviewed at least once a year.", "Security questions can be sent through our published security contact."],
  },
  "access-control": {
    benefit: "{org} makes sure only the people who need your work can see it, and gives your account strong protection.",
    covers: "How people are given only the access their role needs, and how accounts are protected.",
    commitments: ["Access follows the least-access principle and is checked on every request.", "Stronger sign-in is available to every account and required for accounts with extra powers.", "Access is removed when someone stops working on the platform.", "Elevated roles are reviewed at least once a year."],
  },
  "cryptography-and-keys": {
    benefit: "At {org}, what you send and store stays private, both on the way and while it is kept.",
    covers: "How data is protected in transit and at rest, and how secret keys are kept and replaced.",
    commitments: ["Traffic to the platform is encrypted, and sensitive stored fields are encrypted.", "Only standard, well-reviewed cryptography is used.", "Secrets are kept out of the code, tracked by name in a private inventory, and replaced regularly and after any suspected exposure."],
  },
  "secure-development-and-change": {
    benefit: "{org} brings you new features safely, and any problem can be undone quickly.",
    covers: "How changes to the platform are reviewed, tested and released, and how a bad release is undone.",
    commitments: ["Every change is checked automatically and approved by the owner before release.", "Security settings are kept under version control and change only through this process.", "A previous version can be restored if a release causes a problem."],
  },
  "vulnerability-and-malware": {
    benefit: "{org} finds and fixes weaknesses early, and keeps harmful files away from your work.",
    covers: "How weaknesses in the platform and its components are found and fixed, and how harmful files are kept out.",
    commitments: ["The code and its components are scanned for known weaknesses.", "Anyone can report a vulnerability through our security contact, and reports are acknowledged.", "Fixes are made according to how serious the problem is."],
  },
  "logging-and-monitoring": {
    benefit: "{org} notices problems early and keeps a reliable record of what happened to your data.",
    covers: "How we keep a trustworthy record of important activity and notice problems early.",
    commitments: ["Important actions are recorded in a log that the product cannot edit.", "Unusual activity is checked for daily.", "Logs never contain passwords or full payment details.", "Platform health is shown on the public status page."],
  },
  "incident-management": {
    benefit: "If something goes wrong, {org} handles it quickly, openly and by the book, and tells you when it affects you.",
    covers: "How we respond when something goes wrong with security or availability.",
    commitments: ["Incidents are ranked by severity, contained and recovered in set steps.", "Where the law requires, regulators and affected people are told within the legal deadlines.", "Every incident is recorded and a plain summary is published.", "We run response exercises and record them."],
  },
  "continuity-and-recovery": {
    benefit: "{org} keeps your work available and brings the platform back quickly after a failure.",
    covers: "How we keep the platform available and bring it back after a failure.",
    commitments: ["We publish our recovery goals on the Trust page.", "A written recovery procedure exists and is rehearsed and recorded.", "The plan is reviewed at least once a year and after significant change."],
  },
  "data-governance-and-privacy": {
    benefit: "At {org}, your personal data is used only for what we told you, never sold, and always yours to control.",
    covers: "How data is classified and handled according to its sensitivity and the promises in our privacy notice.",
    commitments: ["Personal data is used only for the purposes in the privacy notice.", "We do not sell personal data, and optional cookies are off until you agree.", "People can view, correct, export and delete their data.", "A new processor is listed in the privacy notice before it receives data."],
  },
  "government-data-requests": {
    benefit: "{org} shares your data with authorities only when the law truly requires it, and tells you where allowed.",
    covers: "How we respond to any request from a public authority for personal data.",
    commitments: ["Requests go to the platform owner and are checked for legal basis and scope.", "We disclose only what the law requires.", "Unless the law forbids it, the person concerned is told.", "Each request and decision is recorded."],
  },
  "suppliers-and-shared-responsibility": {
    benefit: "{org} checks every outside service that touches your data first and holds it to data-protection terms.",
    covers: "How we choose and monitor outside services, and who is responsible for which control.",
    commitments: ["Suppliers that handle personal data are checked before they receive it and reviewed regularly.", "Suppliers must agree to data-protection terms.", "Who is responsible for each control is stated in our self-assessment."],
  },
  "network-and-infrastructure": {
    benefit: "{org} runs on secure, professionally managed hosting with as little exposed to the internet as possible.",
    covers: "How the platform's network, hosting and domain settings are kept secure.",
    commitments: ["We run no servers of our own; hosting security is provided by our providers.", "Only the services the platform needs are exposed to the internet.", "Network and domain settings are reviewed at least once a year."],
  },
  "policy-exceptions": {
    benefit: "At {org}, rules are not quietly bent: any exception is approved, time-limited and recorded.",
    covers: "What happens when a rule cannot be followed.",
    commitments: ["An exception needs the platform owner's approval, a reason and an end date.", "Exceptions are temporary and reviewed.", "Emergency changes are recorded afterwards."],
  },
  "audit-and-assurance": {
    benefit: "{org} tests its protections continually, and every problem found is fixed and tracked.",
    covers: "How we test whether our controls work and fix what the tests find.",
    commitments: ["Automated checks run on every change.", "We assess ourselves against published standards and say clearly that these are self-assessments, not outside audits.", "Findings are tracked until they are fixed."],
  },
  "interoperability-and-portability": {
    benefit: "With {org}, you are never locked in: your data and content can move with you.",
    covers: "How the platform uses open standards and lets people take their data with them.",
    commitments: ["Open, documented standards are used for interfaces and exchange.", "Account holders can export their data.", "Portals can export their content when they leave."],
  },
  "ai-acceptable-use": {
    benefit: "At {org}, AI helps, people decide, and your content is never used to train models.",
    covers: "How AI is used on the platform: openly, for stated purposes and with a person in charge.",
    commitments: ["AI features are labelled as AI.", "A person, not the AI, makes editorial and publication decisions.", "We do not train or fine-tune models on your content.", "AI use is described on the Trust page and in the privacy notice."],
  },
  "people-security": {
    benefit: "At {org}, everyone who can reach your data has agreed to protect it and loses access once they no longer need it.",
    covers: "What is expected of everyone who is given access to the platform's systems or data.",
    commitments: ["People agree to confidentiality and data-protection terms before they receive access.", "Access is changed or removed the same day someone's role changes or ends.", "Everyone with access completes security training."],
  },
  "security-and-ai-training": {
    benefit: "{org} trains everyone with access to keep your data safe and use AI responsibly.",
    covers: "The training everyone with access completes on handling data safely and using AI responsibly.",
    commitments: ["Training is completed before access and repeated every year.", "It covers phishing, sign-in safety, personal data, reporting incidents and the rules for AI tools.", "Completion is recorded."],
  },
  "device-security": {
    benefit: "{org} handles your data only on checked, secure devices, never on personal ones.",
    covers: "The security checks every device must pass before it is used for platform work.",
    commitments: ["Devices are listed and checked before use and again every year.", "A lost or stolen device is reported the same day and its access is removed.", "Platform data is not kept on personal devices or in personal storage."],
  },
};
