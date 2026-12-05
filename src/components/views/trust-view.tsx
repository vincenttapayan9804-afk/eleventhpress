"use client";

import { openContact } from "@/lib/contact-store";
import { useEffect, useState, type ComponentType } from "react";
import { useApp } from "@/lib/store";
import { DOI_REGISTRAR } from "@/lib/site";
import { MYDATA_INTRO, MYDATA_LIMITS, MYDATA_PRACTICES } from "@/lib/mydata-practices";
import { isWhitelabel, useLegalIdentity, useTenantBranding } from "@/lib/tenant-branding-context";
import { MyDataSignatoryBadge, SustainableWebSignatoryMark } from "@/components/badges/open-badges";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { POLICY_CATEGORY_LABELS, type PublicRegisterRow } from "@/lib/compliance";
import {
  Accessibility,
  Archive,
  Cpu,
  FileCheck2,
  KeyRound,
  LifeBuoy,
  Lock,
  Mail,
  ScrollText,
  Server,
  ShieldCheck,
  Siren,
} from "lucide-react";

/**
 * Trust Center: one public page listing the free, open standards the
 * platform implements and how, for librarians, funders, institutional
 * security reviewers and authors. Same honesty convention as
 * AccessibilityView/PoliciesView: every row describes something that exists
 * in this codebase today; internal assessments are labelled as such (there is
 * no third-party audit or paid certification behind them), and anything
 * still rolling out says so.
 */

type Status = "in-place" | "internally-assessed" | "rolling-out";

const STATUS_LABEL: Record<Status, string> = {
  "in-place": "In place",
  "internally-assessed": "Internally assessed",
  "rolling-out": "Rolling out",
};

const STATUS_CLASS: Record<Status, string> = {
  "in-place": "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  "internally-assessed": "border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-300",
  "rolling-out": "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300",
};

interface Row {
  standard: string;
  /** What it means for authors, readers and institutions, shown first. */
  benefit?: string;
  what: string;
  status: Status;
  /** Optional public evidence, shown as a link under the description. */
  href?: string;
  hrefLabel?: string;
}

const SECURITY: Row[] = [
  { standard: "OWASP ASVS 5.0 · Level 2", benefit: "At {org}, your manuscripts, reviews and account are protected by OWASP's widely used security requirements for web applications.", what: "Application security requirements checked area by area: input handling and output encoding, authentication, sessions, access control, cryptography, secure communication, data protection, configuration and logging.", status: "internally-assessed" },
  { standard: "NIST Cybersecurity Framework 2.0", benefit: "{org} lets institutions review our security in the same framework their own security teams already use, so approving us is faster.", what: "Controls organised under Govern, Identify, Protect, Detect, Respond and Recover — see the breakdown below.", status: "internally-assessed" },
  { standard: "CIS Critical Security Controls v8 · IG1", benefit: "{org} keeps the essential safeguards against the most common attacks in place, so the work you entrust to us stays safe.", what: "The essential-hygiene safeguards: software inventory, secure configuration, account and access management, data protection, audit logs, malware and vulnerability management, incident response.", status: "internally-assessed" },
  { standard: "HSTS preload", benefit: "At {org}, every connection is encrypted, so nobody on the same network can read or alter what you send or read.", what: "Browsers are told to use only secure (HTTPS) connections to eleventhpress.com and all its subdomains for two years. We have asked for the domain to be built into browsers' preload list, so even a first visit is secure; until browsers include it, the same rule applies from the first page a visitor loads.", status: "rolling-out" },
  { standard: "CSA STAR Level 1 (self-assessment)", benefit: "{org} is listed in the Cloud Security Alliance STAR Registry (Level 1), since 30 November 2026 and renewed each year. Authors, institutions and publishers can see, question by question, how their manuscripts and data are protected before they trust us with their work.", what: "We publish our answers to all 283 questions of the CAIQ v4.1 and keep them up to date as the platform changes.", status: "in-place", href: "https://cloudsecurityalliance.org/star/registry/eleventh-press-international-publishing/services/eleventh-press-international-publishing", hrefLabel: "Our STAR Registry listing" },
  { standard: "RFC 9116 security.txt", benefit: "{org} makes it easy for anyone who spots a weakness to reach us straight away, so problems are fixed before they can affect you.", what: "A published, machine-readable contact for reporting vulnerabilities at /.well-known/security.txt.", status: "in-place" },
  { standard: "CycloneDX SBOM", benefit: "{org} knows exactly what software runs the platform, so when a flaw is announced anywhere we can check and fix it quickly.", what: "A software bill of materials generated automatically on every change, listing every component and version shipped.", status: "in-place" },
  { standard: "Automated code scanning", benefit: "At {org}, weaknesses and leaked secrets are caught before a change ever reaches the live platform you use.", what: "Static analysis (Semgrep), secret scanning (Gitleaks) and dependency updates (Dependabot) run on every change and block a release when they fail.", status: "in-place" },
  { standard: "Daily audit-log checks", benefit: "{org} spots suspicious activity around accounts and data within a day, so your account stays in your hands.", what: "Every day the last 24 hours of the audit log are checked against six fixed rules: many failed sign-ins, repeated failures on one account, many password-reset requests, role changes, mass deletions and flagged AI requests. The platform owner is alerted with counts only. These are simple thresholds, not machine-learning detection.", status: "in-place" },
  { standard: "Time-limited privileged access", benefit: "At {org}, special powers expire automatically, so fewer people can reach your data at any given time.", what: "An administrator can give a role with special access for 7, 30, 90 or 365 days. At the end the account goes back to its earlier role, is signed out everywhere, and the change is logged. A permanent grant is still the default.", status: "in-place" },
  { standard: "Key rotation without data loss", benefit: "{org} can renew the keys protecting your connected accounts without you ever having to sign in again.", what: "The key that protects stored account tokens can be changed without anyone having to reconnect: the old key stays read-only, and a daily job re-seals every stored token with the new key.", status: "in-place" },
  { standard: "Institutional sign-on and provisioning", benefit: "With {org}, universities and publishers bring their people on with the accounts they already use, and access ends automatically when someone leaves.", what: "Institutions can let their people sign in with their own accounts (OpenID Connect or SAML 2.0) and add or switch off accounts automatically from their directory (SCIM 2.0). Accounts are only ever linked within the same institution and at its own email domains.", status: "in-place" },
  { standard: "Signed webhooks and scoped API keys", benefit: "{org} lets institutions connect their own systems safely, sharing only the data they choose.", what: "Institutions connect their own systems with API keys limited to their own data and to chosen permissions, stored only as fingerprints, and receive event notifications signed with HMAC-SHA256 and sent only to public https addresses.", status: "in-place" },
  { standard: "Incident register", benefit: "At {org}, every security event is recorded permanently, so we learn from each one and can show exactly what we did.", what: "Each security incident is recorded with its severity, the dates it was noticed and resolved, who was affected and what changed. Records cannot be edited after they are logged, and counts by severity and the average days to resolve are tracked.", status: "in-place" },
];

const CSF: { fn: string; items: string }[] = [
  { fn: "Govern", items: "Published security, privacy, accessibility and AI policies; role-based permissions; each whitelabel portal's data isolated by Postgres row-level security." },
  { fn: "Identify", items: "Software bill of materials, automated dependency inventory and updates, a documented data inventory and cookie inventory." },
  { fn: "Protect", items: "TLS everywhere with HSTS (browser preload requested), a Content-Security-Policy, bcrypt password hashing, TOTP two-factor and passkeys (WebAuthn), AES-256-GCM encryption for sensitive fields, CSRF tokens, HTTP-only session cookies and rate limiting." },
  { fn: "Detect", items: "Code and secret scanning on every change, audit logs of privileged actions, a daily rule check of those logs that alerts the owner, and continuous health checks on the public status page." },
  { fn: "Respond", items: "The incident response plan below, an incident register, and a public vulnerability-disclosure contact." },
  { fn: "Recover", items: "Managed Postgres with provider backups and point-in-time recovery, a documented restore runbook, and recovery targets below." },
];

const EMAIL: Row[] = [
  { standard: "SPF", benefit: "{org} makes sure our emails reach your inbox, and that nobody else can send mail as us.", what: "Lists the only servers allowed to send mail for the domain.", status: "in-place" },
  { standard: "DKIM", benefit: "With {org}, you can be sure a message from us really came from us and was not changed on the way.", what: "Every outgoing message is cryptographically signed.", status: "in-place" },
  { standard: "DMARC", benefit: "{org} has fake emails pretending to be us rejected before they reach authors and reviewers.", what: "Tells receiving servers to reject or quarantine mail that fails SPF/DKIM — stops look-alike phishing from our domain.", status: "in-place" },
  { standard: "MTA-STS (RFC 8461) + TLS-RPT", benefit: "At {org}, mail sent to us is required to travel encrypted, keeping your correspondence private.", what: "Incoming mail must arrive over verified encryption; delivery failures are reported to us.", status: "rolling-out" },
];

const PRIVACY: Row[] = [
  { standard: "EU / UK GDPR", benefit: "{org} gives you Europe's strong data rights wherever you are: see, correct, take away or delete your data.", what: "Lawful bases recorded, data-subject rights honoured (access, correction, export, erasure), records of processing kept.", status: "in-place" },
  { standard: "Philippine Data Privacy Act (RA 10173)", benefit: "At {org}, Philippine privacy law protects your data too, including fast notice if anything ever goes wrong.", what: "Privacy notice, a privacy contact, and breach notification to the National Privacy Commission and affected people within 72 hours.", status: "in-place" },
  { standard: "CCPA / CPRA", benefit: "{org} never sells your personal data or uses it for advertising.", what: "No personal data is sold or shared for advertising; requests to know or delete are honoured.", status: "in-place" },
  { standard: "MyData Declaration", benefit: "{org} is an official signatory of the MyData Declaration. It puts authors, reviewers and readers in control of their own personal data.", what: "We collect only what the service needs, honour privacy signals automatically, and let people see, download and delete their data; how we apply it is set out below.", status: "in-place" },
  { standard: "Global Privacy Control", benefit: "{org} respects your browser's privacy setting automatically, with no banner to fight.", what: "A browser's GPC signal is honoured automatically as an opt-out of every optional cookie — declared at /.well-known/gpc.json.", status: "in-place" },
];

const SCHOLARLY: Row[] = [
  { standard: "COPE Core Practices · ICMJE", benefit: "At {org}, every article is handled to the ethics standards the research world relies on, so authors, reviewers and readers can trust it.", what: "Ethics, authorship, conflicts of interest, corrections and retractions handled to COPE flowcharts and ICMJE recommendations.", status: "in-place" },
  { standard: `${DOI_REGISTRAR} DOIs`, benefit: "{org} gives your work a permanent, citable link that never breaks, so credit follows it wherever it is cited.", what: "Every article gets a persistent DOI. Corrections and retractions are published as dated notices linked from the article.", status: "in-place" },
  { standard: "ORCID · ROR · CRediT (NISO Z39.104)", benefit: "{org} makes sure your work is correctly credited to you and your institution, and that every contributor's role is recognised.", what: "Persistent identifiers for authors and institutions, and the 14-role contributor taxonomy.", status: "in-place" },
  { standard: "DORA (research assessment)", benefit: "{org} has signed the San Francisco Declaration on Research Assessment, and DORA staff are reviewing our signature. DORA asks that research be judged on its own merits, not on the journal it appears in, which gives every author a fair hearing.", what: "We show article-level metrics instead of journal rankings, and our public statement is in the peer review policy.", status: "rolling-out" },
  { standard: "BOAI (Budapest Open Access Initiative)", benefit: "{org} is an official international signatory of the Budapest Open Access Initiative and appears on its public list of organisation signatories. Open access lets every author reach readers everywhere, with no paywall standing between their research and the world.", what: "Every article we publish is free to read from day one, with no login, fee or embargo, under CC BY 4.0, and authors keep their copyright.", status: "in-place" },
  { standard: "Helsinki Initiative on Multilingualism", benefit: "{org} is an official signatory of the Helsinki Initiative on Multilingualism. It values research in every language and locally relevant publishing, so authors are not pushed to give up their own language to be heard.", what: "Our platform is available in English, Spanish, French, Filipino and Chinese, and we give language diversity a fair place in how we assess and share research.", status: "in-place" },
  { standard: "CIVICUS Alliance", benefit: "{org} is a recognised associate member of the CIVICUS Alliance, the global network of civil society organisations. It links scholarly publishing with the communities that use research to drive change.", what: "We keep every article free to read so civil society organisations, students and policymakers can use our authors' work without barriers.", status: "in-place" },
  { standard: "Publishers Global directory", benefit: "{org} is an approved member organisation of the Publishers Global directory of publishers and service providers. It helps authors, publishers and partners around the world find us and see what we offer.", what: "Our profile sets out our services, from double-blind peer review and permanent DOIs to open harvesting, syndication and book publishing.", status: "in-place", href: "https://www.publishersglobal.com/directory/supplier-profile/31559", hrefLabel: "Our directory profile" },
  { standard: "Refaad (official member institution)", benefit: "{org} is an official member institution of Refaad for Studies and Research. It connects our authors with an international community of researchers, institutions and journals.", what: "We take an active part in that community and keep our authors' work openly available so it can be found, read and cited more widely.", status: "in-place", href: "https://www.refaad.com/", hrefLabel: "Refaad" },
  { standard: "Sustainable Web Manifesto", benefit: "{org} is an official signatory of the Sustainable Web Manifesto, for a web that is clean, efficient, open, honest, regenerative and resilient. It makes research reachable for readers everywhere, including on slow connections and older devices, while using less energy.", what: "We keep pages light, serve our own fonts, respect reduced-motion settings and publish our platform status openly.", status: "in-place" },
  { standard: "JATS · OAI-PMH 2.0 · Dublin Core", benefit: "With {org}, indexers, libraries and repositories pick up your article automatically, so more readers find it.", what: "Standard full-text XML and a harvesting endpoint for indexers and repositories.", status: "in-place" },
  { standard: "FAIR Signposting", benefit: "{org} lets search engines and research tools find and connect every part of your article, from data to licence.", what: "Machine-readable links from each article page to its DOI, authors, PDF, metadata and licence — and back from the PDF.", status: "in-place" },
  { standard: "KBART (NISO RP-9)", benefit: "{org} helps libraries add our journals to their catalogues quickly, putting your work in front of their readers.", what: "A title list libraries load into their catalogues and link resolvers: /api/export/kbart.", status: "in-place" },
  { standard: "COUNTER Release 5 · SUSHI", benefit: "{org} gives institutions and authors trustworthy, comparable reading figures for every article.", what: "Standardised usage statistics libraries can harvest.", status: "in-place" },
  { standard: "TOP Guidelines (2025)", benefit: "At {org}, clear transparency rules make published research easier to check, reuse and build on.", what: "Transparency and openness practices — see the statement below.", status: "in-place" },
];

const TOP: { practice: string; level: string }[] = [
  { practice: "Study registration", level: "Disclosed — authors state whether and where the study was registered." },
  { practice: "Study protocol", level: "Disclosed — authors state whether a protocol exists and where it can be found." },
  { practice: "Analysis plan", level: "Disclosed — authors state whether the analysis was pre-specified." },
  { practice: "Materials transparency", level: "Disclosed — authors state where materials can be obtained." },
  { practice: "Data transparency", level: "Disclosed, sharing encouraged — every article carries a data availability statement; datasets can be deposited and cited with their own DOI." },
  { practice: "Analytic code transparency", level: "Disclosed, sharing encouraged — authors state where code is available and may cite it as a dataset." },
  { practice: "Reporting transparency", level: "Disclosed — authors follow the relevant reporting guideline (e.g. CONSORT, PRISMA, STROBE) and say which." },
];

const ARCHIVING: { version: string; policy: string }[] = [
  { version: "Submitted version (preprint)", policy: "May be posted anywhere, at any time, including before submission." },
  { version: "Accepted manuscript", policy: "May be posted in any repository or website on acceptance, with no embargo, under CC BY 4.0." },
  { version: "Published version", policy: "Open access immediately under CC BY 4.0 — may be posted anywhere, with no embargo." },
  { version: "Conditions", policy: "Authors retain copyright. Please link to the published version with its DOI." },
];

const AI_ROWS: Row[] = [
  { standard: "EU AI Act · Article 50 transparency", benefit: "At {org}, you always know when something was produced by AI.", what: "Every feature that generates text or images with AI is labelled as AI-generated where you see the output.", status: "in-place" },
  { standard: "COPE position on AI and authorship", benefit: "{org} keeps authorship human, so credit and responsibility belong to the people who did the work.", what: "AI tools cannot be listed as authors; authors must disclose any use of generative AI in writing, data or images.", status: "in-place" },
  { standard: "Human oversight", benefit: "At {org}, a person, not a machine, decides what appears in published work.", what: "AI suggestions that change published content (alt text, translations, accessibility fixes) are reviewed and approved by an editor before they appear.", status: "in-place" },
  { standard: "MyData Declaration · your data in AI features", benefit: "With {org}, you can use our AI tools without handing over your identity.", what: "Questions you ask the assistant and manuscript text sent for editorial triage go to AI model providers without your account details, and you can delete any assistant conversation at any time. See how we apply the MyData Declaration under Privacy.", status: "in-place" },
  { standard: "AI request guard and usage log", benefit: "{org} protects its AI features against misuse and keeps what you ask private.", what: "Text sent to an AI model is checked for common prompt-injection wording. A match is flagged and logged, and the model is told to treat the text only as material to work on; it is not blocked, because real manuscripts can quote such phrases. Replies are checked for secret-looking strings. Each call is logged with provider, model, timing and sizes, never the question or answer text. The checks cover common wording only and are not a guarantee.", status: "in-place" },
  { standard: "AI model file checks", benefit: "{org} can make sure only verified, untampered AI models run on the platform.", what: "The small models we run ourselves (for search and for speech) can be pinned to SHA-256 checksums, and a pinned model whose files do not match is not used. The check is built; no model is pinned yet.", status: "rolling-out" },
];

function StatusBadge({ status }: { status: Status }) {
  return (
    <Badge variant="outline" className={`shrink-0 whitespace-nowrap text-[10px] ${STATUS_CLASS[status]}`}>
      {STATUS_LABEL[status]}
    </Badge>
  );
}

function Section({
  icon: Icon,
  title,
  intro,
  children,
  id,
}: {
  icon: ComponentType<{ className?: string }>;
  title: string;
  intro?: string;
  children: React.ReactNode;
  id: string;
}) {
  return (
    <section className="mt-12 scroll-mt-24" id={id} aria-labelledby={`${id}-title`}>
      <div className="flex flex-wrap items-center gap-2">
        <Icon className="h-5 w-5 text-primary" aria-hidden="true" />
        <h2 id={`${id}-title`} className="font-display text-2xl font-semibold">{title}</h2>
      </div>
      {intro && <p className="mt-2 max-w-3xl text-sm text-muted-foreground">{intro}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

/** Benefit lines name the organisation: Eleventh Press on the platform site, the portal's own name on white-label sites. */
function withOrg(text: string, org: string): string {
  return text.replaceAll("{org}", org);
}

function RowList({ rows, org }: { rows: Row[]; org: string }) {
  return (
    <Card className="paper-card">
      <CardContent className="divide-y divide-border p-0">
        {rows.map((r) => (
          <div key={r.standard} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
            <div className="min-w-0">
              <p className="font-display text-sm font-semibold">{r.standard}</p>
              {r.benefit && <p className="mt-1 text-sm leading-relaxed text-foreground/90" data-testid="trust-benefit">{withOrg(r.benefit, org)}</p>}
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{r.what}</p>
              {r.href && (
                <a href={r.href} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block text-xs font-medium text-primary underline-offset-2 hover:underline">
                  {r.hrefLabel ?? "View"} ↗
                </a>
              )}
            </div>
            <StatusBadge status={r.status} />
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

function PairList({ rows, keyLabel }: { rows: { a: string; b: string }[]; keyLabel: string }) {
  return (
    <Card className="paper-card">
      <CardContent className="p-0">
        <dl className="divide-y divide-border">
          {rows.map((r) => (
            <div key={r.a} className="grid gap-1 p-4 sm:grid-cols-[minmax(0,14rem)_1fr] sm:gap-6">
              <dt className="font-display text-sm font-semibold">
                <span className="sr-only">{keyLabel}: </span>
                {r.a}
              </dt>
              <dd className="text-xs leading-relaxed text-muted-foreground">{r.b}</dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  );
}

/** Adopted policies and their review dates, from the owner's private Compliance Register (titles and dates only). */
interface PublicSubprocessorRow { name: string; purpose: string; dataShared: string; location: string }

function usePolicyRegister(): { policies: PublicRegisterRow[]; subprocessors: PublicSubprocessorRow[] } {
  const [rows, setRows] = useState<PublicRegisterRow[]>([]);
  const [subs, setSubs] = useState<PublicSubprocessorRow[]>([]);
  useEffect(() => {
    let cancelled = false;
    fetch("/api/trust/register")
      .then((r) => (r.ok ? r.json() : { policies: [] }))
      .then((d) => {
        if (cancelled) return;
        if (Array.isArray(d.policies)) setRows(d.policies);
        if (Array.isArray(d.subprocessors)) setSubs(d.subprocessors);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);
  return { policies: rows, subprocessors: subs };
}

function fmtDate(iso: string | null): string {
  return iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—";
}

function SubprocessorList({ rows }: { rows: PublicSubprocessorRow[] }) {
  return (
    <Card className="paper-card">
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Outside services that process platform data</caption>
            <thead>
              <tr className="border-b border-border text-xs text-muted-foreground">
                <th scope="col" className="p-3 font-medium">Service</th>
                <th scope="col" className="p-3 font-medium">What it does</th>
                <th scope="col" className="p-3 font-medium">Data it receives</th>
                <th scope="col" className="p-3 font-medium">Where</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((r) => (
                <tr key={r.name} data-testid="subprocessor-row">
                  <th scope="row" className="p-3 align-top font-display text-sm font-semibold">{r.name}</th>
                  <td className="p-3 align-top text-xs text-muted-foreground">{r.purpose}</td>
                  <td className="p-3 align-top text-xs text-muted-foreground">{r.dataShared}</td>
                  <td className="p-3 align-top text-xs text-muted-foreground">{r.location}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}

function PolicyRegister({ rows, org }: { rows: PublicRegisterRow[]; org: string }) {
  return (
    <Card className="paper-card">
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Adopted policies with their version, last review and next review dates</caption>
            <thead>
              <tr className="border-b border-border text-xs text-muted-foreground">
                <th scope="col" className="p-3 font-medium">Policy</th>
                <th scope="col" className="p-3 font-medium">Version</th>
                <th scope="col" className="p-3 font-medium">Last reviewed</th>
                <th scope="col" className="p-3 font-medium">Next review</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((r) => (
                <tr key={r.title} data-testid="policy-row">
                  <th scope="row" className="p-3 align-top font-display text-sm font-semibold">
                    {r.title}
                    <span className="block text-[11px] font-normal text-muted-foreground">{POLICY_CATEGORY_LABELS[r.category]}</span>
                    {r.summary && <span className="mt-1 block font-sans text-xs font-normal leading-relaxed text-foreground/90" data-testid="policy-benefit">{withOrg(r.summary.benefit, org)}</span>}
                    {r.summary && (
                      <details className="mt-1 font-sans" data-testid="policy-summary">
                        <summary className="cursor-pointer text-[11px] font-medium text-primary underline-offset-2 hover:underline">What this covers</summary>
                        <p className="mt-1 text-xs font-normal text-muted-foreground">{r.summary.covers}</p>
                        <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs font-normal text-muted-foreground">
                          {r.summary.commitments.map((c) => <li key={c}>{c}</li>)}
                        </ul>
                      </details>
                    )}
                  </th>
                  <td className="p-3 align-top text-xs text-muted-foreground">{r.version}</td>
                  <td className="p-3 align-top text-xs text-muted-foreground">{fmtDate(r.lastReviewedAt)}</td>
                  <td className="p-3 align-top text-xs">
                    <span className={r.state === "OVERDUE" ? "font-medium text-red-700 dark:text-red-300" : "text-muted-foreground"}>
                      {fmtDate(r.nextReviewDue)}
                      {r.state === "OVERDUE" && " · review overdue"}
                      {r.state === "DUE_SOON" && " · due soon"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}

const NAV = [
  { id: "security", label: "Security" },
  { id: "incidents", label: "Incidents" },
  { id: "email", label: "Email" },
  { id: "privacy", label: "Privacy" },
  { id: "accessibility", label: "Accessibility" },
  { id: "scholarly", label: "Open scholarship" },
  { id: "archiving", label: "Archiving" },
  { id: "ai", label: "AI" },
];

export function TrustView() {
  const legal = useLegalIdentity();
  const branding = useTenantBranding();
  // Eleventh Press's own signatures, memberships and listings (DORA, BOAI, Helsinki, the Sustainable Web Manifesto, MyData,
  // CIVICUS, Publishers Global, Refaad, CSA STAR), so white-label sites never list them.
  const ownSignature = /^(DORA|BOAI|Helsinki|Sustainable Web|MyData|CIVICUS|Publishers Global|Refaad|CSA STAR)/;
  const scholarlyRows = isWhitelabel(branding) ? SCHOLARLY.filter((r) => !ownSignature.test(r.standard)) : SCHOLARLY;
  const privacyRows = isWhitelabel(branding) ? PRIVACY.filter((r) => !ownSignature.test(r.standard)) : PRIVACY;
  const { setView } = useApp();
  const org = isWhitelabel(branding) ? branding.siteName || branding.tenantName || legal.orgName : "Eleventh Press";
  const { policies: policyRows, subprocessors } = usePolicyRegister();
  const showPolicies = !isWhitelabel(branding) && (policyRows.length > 0 || subprocessors.length > 0);
  const nav = showPolicies ? [...NAV.slice(0, 2), { id: "policies", label: "Policies" }, ...NAV.slice(2)] : NAV;

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="border-b border-border pb-8">
        <p className="eyebrow">Governance</p>
        <h1 className="mt-2 font-display text-4xl font-semibold sm:text-5xl">Trust Center</h1>
        <p className="mt-3 max-w-2xl text-sm text-muted-foreground">
          Everything {legal.orgName} does to keep your work safe, your data yours, your research open and findable,
          and our platform usable by everyone, with exactly how we do it. Items marked <em>internally assessed</em> are
          checked by us against the published standard.
        </p>
        <nav aria-label="On this page" className="mt-5 flex flex-wrap gap-2">
          {nav.map((n) => (
            <a
              key={n.id}
              href={`#${n.id}`}
              className="rounded-full border border-border px-3 py-1 text-xs text-muted-foreground transition-colors hover:border-primary hover:text-primary"
            >
              {n.label}
            </a>
          ))}
        </nav>
      </div>

      <Section id="security" icon={ShieldCheck} title="Security" intro={`At ${org}, your manuscripts, reviews and account are protected by widely recognised security frameworks, the same ones institutional security reviews ask about, so universities and publishers can approve working with us quickly.`}>
        <RowList org={org} rows={isWhitelabel(branding) ? SECURITY.filter((r) => r.standard !== "HSTS preload" && !ownSignature.test(r.standard)) : SECURITY} />
        <p className="mt-6 text-xs font-semibold uppercase tracking-wide text-muted-foreground">NIST CSF 2.0 at a glance</p>
        <p className="mt-2 max-w-3xl text-sm text-muted-foreground">How {org} governs, finds, protects, detects, responds and recovers, so your work is safe at every step.</p>
        <div className="mt-2">
          <PairList keyLabel="Function" rows={CSF.map((c) => ({ a: c.fn, b: c.items }))} />
        </div>
      </Section>

      <Section
        id="incidents"
        icon={Siren}
        title="Incident response & continuity"
        intro={`If something ever goes wrong, ${org} tells you quickly and brings service back fast. Here is exactly what we do, and how soon.`}
      >
        <Card className="paper-card">
          <CardContent className="p-6">
            <ol className="space-y-3 text-sm">
              {[
                ["Detect & triage", "Every alert or report is assessed and given a severity within 1 hour during staffed hours."],
                ["Contain", "Affected accounts, keys or features are isolated; credentials are rotated where needed."],
                ["Notify", "If personal data may be affected, we tell the people involved and the relevant regulator (the National Privacy Commission, or an EU/UK authority) within 72 hours of becoming aware."],
                ["Recover", "Service is restored from known-good code and data, then verified."],
                ["Learn", "A plain-language incident summary is posted on the status page, and the fix is tracked to completion."],
              ].map(([t, d], i) => (
                <li key={t} className="flex gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                    {i + 1}
                  </span>
                  <span>
                    <span className="font-semibold">{t}.</span>{" "}
                    <span className="text-muted-foreground">{d}</span>
                  </span>
                </li>
              ))}
            </ol>
            <div className="mt-6 grid gap-3 sm:grid-cols-3">
              <div className="rounded-md border border-border p-3">
                <p className="text-xs text-muted-foreground">Recovery point target</p>
                <p className="font-display text-lg font-semibold">≤ 24 hours</p>
              </div>
              <div className="rounded-md border border-border p-3">
                <p className="text-xs text-muted-foreground">Recovery time target</p>
                <p className="font-display text-lg font-semibold">≤ 4 hours</p>
              </div>
              <div className="rounded-md border border-border p-3">
                <p className="text-xs text-muted-foreground">Live service status</p>
                <a href="/status" className="font-display text-lg font-semibold text-primary underline-offset-2 hover:underline">
                  Status page
                </a>
              </div>
            </div>
          </CardContent>
        </Card>
      </Section>

      {showPolicies && (
        <Section
          id="policies"
          icon={ScrollText}
          title="Policy register"
          intro={`${org} runs the platform by written rules, each reviewed at least once a year, so the way we protect your work never depends on memory or goodwill. Each policy has a short public summary of what it does for you; the full texts stay internal because they describe how our defences work. Dates come from our own register.`}
        >
          {policyRows.length > 0 && <PolicyRegister rows={policyRows} org={org} />}
          {subprocessors.length > 0 && (
            <div className="mt-6">
              <h3 className="mb-1 font-display text-lg font-semibold">Outside services that process data</h3>
              <p className="mb-3 text-sm text-muted-foreground">{org} shows you every outside service that touches your data, what it does and what it receives. We keep this list up to date and review it at least once a year.</p>
              <SubprocessorList rows={subprocessors} />
            </div>
          )}
        </Section>
      )}

      <Section id="email" icon={Mail} title="Email authenticity" intro={`Emails from ${org} reach you, can be trusted, and cannot be convincingly faked, which protects authors and reviewers from phishing.`}>
        <RowList org={org} rows={EMAIL} />
      </Section>

      <Section id="privacy" icon={Lock} title="Privacy" intro={`At ${org}, your personal data stays yours: we collect only what the service needs, never sell it, and you can see, take away or delete it at any time.`}>
        <RowList org={org} rows={privacyRows} />
        {!isWhitelabel(branding) && (
          <a href="https://mydata.org/participate/declaration/signatories/" target="_blank" rel="noopener" data-testid="trust-mydata-badge" className="mt-4 inline-flex hover:opacity-80" aria-label="MyData Declaration signatory (opens MyData's list of signatories)">
            <MyDataSignatoryBadge className="h-16" />
          </a>
        )}
        {!isWhitelabel(branding) && (
          <div id="mydata" data-testid="trust-mydata-practice">
            <p className="mt-6 text-xs font-semibold uppercase tracking-wide text-muted-foreground">How we apply the MyData Declaration</p>
            <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
              {MYDATA_INTRO}
            </p>
            <div className="mt-2">
              <PairList keyLabel="Practice" rows={MYDATA_PRACTICES} />
            </div>
            <Card className="paper-card mt-4">
              <CardContent className="p-6 text-xs leading-relaxed text-muted-foreground">
                <p>
                  <span className="font-semibold text-foreground">Good to know.</span> {MYDATA_LIMITS}
                </p>
              </CardContent>
            </Card>
          </div>
        )}
        <div className="mt-4 flex flex-wrap gap-3">
          <Button variant="outline" size="sm" onClick={() => setView("privacy")}>Privacy Policy</Button>
          <Button variant="outline" size="sm" asChild>
            <a href="/cookie-policy">Cookie Policy</a>
          </Button>
        </div>
      </Section>

      <Section id="accessibility" icon={Accessibility} title="Accessibility" intro={`At ${org}, research is for everyone. Our pages, PDFs and e-books are built so readers with disabilities can use them fully, which also widens every author's audience.`}>
        <RowList org={org}
          rows={[
            { standard: "WCAG 2.2 Level AA", benefit: "{org} builds every page so all readers, including people who use screen readers, keyboards or magnification, can use it.", what: "Our target for every page; automated axe-core checks run on every change and block a release on failure.", status: "internally-assessed" },
            { standard: "Accessibility Conformance Report (VPAT 2.5 INT)", benefit: "{org} gives universities and public bodies the accessibility report their procurement rules ask for.", what: "A criterion-by-criterion report covering WCAG 2.2, US Section 508 and EU EN 301 549, published on our Accessibility page.", status: "internally-assessed" },
            { standard: "Tagged PDF (ISO 14289 PDF/UA structure)", benefit: "At {org}, article PDFs read clearly aloud with screen readers, so research reaches readers with visual impairments.", what: "Article PDFs carry a full structure tree — headings, paragraphs, lists, tables with header cells, figures with alt text — plus a document language, and mark page furniture as decoration so screen readers skip it.", status: "in-place" },
            { standard: "EPUB Accessibility 1.1", benefit: "{org} makes e-books that work with assistive technology, so more readers can enjoy them.", what: "Every e-book declares its accessibility features, and only claims WCAG conformance when every image has a text alternative.", status: "in-place" },
            { standard: "Language of page (WCAG 3.1.1)", benefit: "With {org}, screen readers speak the page in your language, correctly pronounced.", what: "The page language follows the language you choose, so screen readers read it with the right voice.", status: "in-place" },
          ]}
        />
        <div className="mt-4">
          <Button variant="outline" size="sm" onClick={() => setView("accessibility")}>Accessibility statement & report</Button>
        </div>
      </Section>

      <Section id="scholarly" icon={FileCheck2} title="Open scholarship" intro={`${org} makes sure your research is found, credited and reused: these standards and commitments carry it to indexers, libraries, funders and readers worldwide, and keep it open for good.`}>
        <RowList org={org} rows={scholarlyRows} />
        {!isWhitelabel(branding) && (
          <a href="https://www.sustainablewebmanifesto.com/signatures/" target="_blank" rel="noopener" data-testid="trust-swm-mark" className="mt-4 inline-flex hover:opacity-80" aria-label="Signatory of the Sustainable Web Manifesto (opens the Manifesto's list of signatures)">
            <SustainableWebSignatoryMark className="h-16 w-16" />
          </a>
        )}
        <p className="mt-6 text-xs font-semibold uppercase tracking-wide text-muted-foreground">TOP Guidelines statement</p>
        <p className="mt-2 max-w-3xl text-sm text-muted-foreground">At {org}, clear openness practices make research easier to trust, check and build on.</p>
        <div className="mt-2">
          <PairList keyLabel="Practice" rows={TOP.map((t) => ({ a: t.practice, b: t.level }))} />
        </div>
      </Section>

      <Section
        id="archiving"
        icon={Archive}
        title="Self-archiving & preservation"
        intro={`With ${org}, you can share every version of your work wherever you like, with no embargo, and it is preserved for the long term. Our policy is set out in the form used by Sherpa Romeo and institutional repositories.`}
      >
        <PairList keyLabel="Version" rows={ARCHIVING.map((a) => ({ a: a.version, b: a.policy }))} />
        <Card className="paper-card mt-4">
          <CardContent className="p-6 text-xs leading-relaxed text-muted-foreground">
            <p>
              <span className="font-semibold text-foreground">Preservation.</span> {org} keeps your published work available for future readers, even beyond the life of any one platform. Our public{" "}
              <a href="/preservation-manifest" className="text-primary underline-offset-2 hover:underline">preservation manifest</a>{" "}
              carries the LOCKSS permission statement, so CLOCKSS and other LOCKSS-network archives may collect and preserve
              every published issue; dark-archive status is tracked per journal and only announced once an archive confirms it. Articles and datasets can also be
              deposited in Zenodo (CERN), which keeps a permanent copy with its own DOI.
            </p>
          </CardContent>
        </Card>
      </Section>

      <Section id="ai" icon={Cpu} title="Responsible AI" intro={`At ${org}, AI helps editors and readers work faster, while people stay in charge, authorship stays human and your content is never used to train AI models.`}>
        <RowList org={org} rows={isWhitelabel(branding) ? AI_ROWS.filter((r) => !ownSignature.test(r.standard)) : AI_ROWS} />
      </Section>

      <section className="mt-14 rounded-md border border-border bg-card p-8 text-center">
        <LifeBuoy className="mx-auto h-6 w-6 text-primary" aria-hidden="true" />
        <h2 className="mt-3 font-display text-2xl font-semibold">Questions or a security report?</h2>
        <p className="mx-auto mt-2 max-w-xl text-sm text-muted-foreground">
          Security researchers, librarians and institutional reviewers are welcome to contact us; every report helps
          keep our authors' work safe. We acknowledge vulnerability reports within 3 working days.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <Button onClick={() => openContact("security")} data-testid="cta-contact-security">
            <KeyRound className="mr-2 h-4 w-4" /> Report a vulnerability
          </Button>
          <Button variant="outline" asChild>
            <a href="/.well-known/security.txt">
              <ScrollText className="mr-2 h-4 w-4" /> security.txt
            </a>
          </Button>
          <Button variant="outline" asChild>
            <a href="/status">
              <Server className="mr-2 h-4 w-4" /> Platform status
            </a>
          </Button>
        </div>
      </section>
    </div>
  );
}
