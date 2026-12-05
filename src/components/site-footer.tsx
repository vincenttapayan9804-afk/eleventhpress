"use client";

import { BoaiSignatoryLogo, CcLicenceBadge, DoraSignatoryBadge, MyDataSignatoryBadge, OpenAccessIcon, PublishersGlobalLogo, RefaadLogo, SustainableWebSignatoryMark } from "@/components/badges/open-badges";
import { useTranslations } from "next-intl";
import { POWERED_BY_CREDIT, POWERED_BY_URL } from "@/lib/powered-by";
import { useApp } from "@/lib/store";
import { SpaLink } from "@/components/spa-link";
import {
  Cookie,
  Globe,
  Mail,
  Phone,
  MapPin,
  Facebook,
  Linkedin,
  Instagram,
  Youtube,
  Twitter,
  Music2,
  GraduationCap,
  type LucideIcon,
} from "lucide-react";
import { openCookiePreferences } from "@/lib/cookie-consent";
import { DOI_REGISTRAR, JOURNAL_IDENTITY } from "@/lib/site";
import { useTenantBranding, isWhitelabel, type ClientBranding } from "@/lib/tenant-branding-context";

const SOCIAL_ICONS: Record<string, { icon: LucideIcon; label: string }> = {
  facebook: { icon: Facebook, label: "Facebook" },
  x: { icon: Twitter, label: "X (Twitter)" },
  linkedin: { icon: Linkedin, label: "LinkedIn" },
  instagram: { icon: Instagram, label: "Instagram" },
  youtube: { icon: Youtube, label: "YouTube" },
  tiktok: { icon: Music2, label: "TikTok" },
  researchgate: { icon: GraduationCap, label: "ResearchGate" },
};

/** Organization contact block — renders only the details the tenant has set. */
function FooterContact({ branding }: { branding: ClientBranding }) {
  const emails = [branding.officialEmail, branding.supportEmail].filter((v, i, a): v is string => !!v && a.indexOf(v) === i);
  const phones = [branding.phone, branding.phoneAlt].filter((v): v is string => !!v);
  const socials = Object.entries(branding.socialLinks ?? {}).filter(([k, v]) => v && SOCIAL_ICONS[k]);
  if (!emails.length && !phones.length && !branding.address && !branding.websiteUrl && !socials.length) return null;
  return (
    <div className="mt-5 space-y-2 text-sm text-muted-foreground" data-testid="footer-contact">
      {emails.map((e) => (
        <a key={e} href={`mailto:${e}`} className="flex items-center gap-2 hover:text-primary transition-colors">
          <Mail className="h-3.5 w-3.5 shrink-0" /> {e}
        </a>
      ))}
      {phones.map((p) => (
        <a key={p} href={`tel:${p.replace(/[^0-9+]/g, "")}`} className="flex items-center gap-2 hover:text-primary transition-colors">
          <Phone className="h-3.5 w-3.5 shrink-0" /> {p}
        </a>
      ))}
      {branding.websiteUrl && (
        <a href={branding.websiteUrl} target="_blank" rel="noreferrer" className="flex items-center gap-2 hover:text-primary transition-colors">
          <Globe className="h-3.5 w-3.5 shrink-0" /> {branding.websiteUrl.replace(/^https?:\/\//, "").replace(/\/$/, "")}
        </a>
      )}
      {branding.address && (
        <p className="flex items-start gap-2">
          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" /> <span className="whitespace-pre-line">{branding.address}</span>
        </p>
      )}
      {socials.length > 0 && (
        <div className="flex flex-wrap gap-2 pt-1">
          {socials.map(([key, url]) => {
            const { icon: Icon, label } = SOCIAL_ICONS[key];
            return (
              <a
                key={key}
                href={url}
                target="_blank"
                rel="noreferrer"
                aria-label={label}
                title={label}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-border text-muted-foreground transition-colors hover:border-primary hover:bg-primary hover:text-primary-foreground"
              >
                <Icon className="h-3.5 w-3.5" />
              </a>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function SiteFooter() {
  const setView = useApp((s) => s.setView);
  const t = useTranslations("footer");
  const branding = useTenantBranding();
  const whitelabel = isWhitelabel(branding);
  return (
    <footer className="mt-auto">
      <div className="royal-divider" />
      <div className="glass border-t border-[var(--royal-300)]/10">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="grid gap-10 md:grid-cols-4">
            <div className="md:col-span-2">
              <div className="flex items-center gap-3">
                {branding.logoUrl ? (
                  <img src={branding.logoUrl} alt={branding.siteName || "Eleventh Press"} className="h-10 w-auto max-w-[140px] object-contain" />
                ) : (
                  <span className="wax-mark">
                    <span className="wax-mark-text">EP</span>
                  </span>
                )}
                <div>
                  <p className="font-display text-lg font-semibold text-foreground">
                    {branding.siteName || "Eleventh Press International Publishing™"}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {branding.tagline || t("tagline", { registrar: DOI_REGISTRAR })}
                  </p>
                </div>
              </div>
              <p className="mt-5 max-w-md text-sm leading-relaxed text-muted-foreground">
                {whitelabel
                  ? `The research publishing platform of ${branding.siteName || branding.tenantName}: peer review, open access publishing, research administration and institutional analytics in one place.`
                  : t("description", { registrar: DOI_REGISTRAR })}
              </p>
              {!whitelabel && (
                <p className="mt-4 text-xs text-muted-foreground">
                  {t("issnLine")}
                </p>
              )}
              <FooterContact branding={branding} />
            </div>

            <div>
              <p className="eyebrow mb-3">{t("exploreLabel")}</p>
              <ul className="space-y-2.5 text-sm">
                <li><SpaLink to={{ view: "home" }} onNavigate={() => setView("home")} className="text-muted-foreground hover:text-primary transition-colors">{t("home")}</SpaLink></li>
                <li><SpaLink to={{ view: "browse" }} onNavigate={() => setView("browse")} className="text-muted-foreground hover:text-primary transition-colors">{t("allArticles")}</SpaLink></li>
                <li><a href="/archive" data-testid="footer-archive" className="text-muted-foreground hover:text-primary transition-colors">{t("archiveByDate")}</a></li>
                <li><SpaLink to={{ view: "authors" }} onNavigate={() => setView("authors")} className="text-muted-foreground hover:text-primary transition-colors">{t("authorsDirectory")}</SpaLink></li>
                <li><SpaLink to={{ view: "experts" }} onNavigate={() => setView("experts")} className="text-muted-foreground hover:text-primary transition-colors">{t("expertsDirectory")}</SpaLink></li>
                <li><SpaLink to={{ view: "resources" }} onNavigate={() => setView("resources")} className="text-muted-foreground hover:text-primary transition-colors">{t("resources")}</SpaLink></li>
                <li><SpaLink to={{ view: "about" }} onNavigate={() => setView("about")} className="text-muted-foreground hover:text-primary transition-colors">{t("aboutJournal")}</SpaLink></li>
                <li><SpaLink to={{ view: "faqs" }} onNavigate={() => setView("faqs")} className="text-muted-foreground hover:text-primary transition-colors">{t("faqs")}</SpaLink></li>
                <li><SpaLink to={{ view: "pricing" }} onNavigate={() => setView("pricing")} className="text-muted-foreground hover:text-primary transition-colors">Pricing</SpaLink></li>
                <li><a href="/api/oai-pmh?verb=Identify" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-muted-foreground hover:text-primary transition-colors"><Globe className="h-3 w-3" /> {t("oaiEndpoint")}</a></li>
                <li><a href="/openapi.json" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-muted-foreground hover:text-primary transition-colors"><Globe className="h-3 w-3" /> {t("apiSpec")}</a></li>
              </ul>
            </div>

            <div>
              <p className="eyebrow mb-3">{t("policiesLabel")}</p>
              <ul className="space-y-2.5 text-sm text-muted-foreground">
                <li><a href="/policies/open-access" data-testid="footer-policy-open-access" className="inline-flex items-center gap-1.5 underline-offset-2 hover:text-primary hover:underline transition-colors"><OpenAccessIcon className="h-3.5 w-3.5" title="" />{t("policyOpenAccess")}</a></li>
                <li><a href="/policies/peer-review" data-testid="footer-policy-peer-review" className="underline-offset-2 hover:text-primary hover:underline transition-colors">{t("policyPeerReview")}</a></li>
                <li><a href="/policies/doi-deposit" data-testid="footer-policy-doi-deposit" className="underline-offset-2 hover:text-primary hover:underline transition-colors">{t("policyCrossref", { registrar: DOI_REGISTRAR })}</a></li>
                <li>
                  <SpaLink
                    to={{ view: "privacy" }}
                    onNavigate={() => setView("privacy")}
                    data-testid="footer-nav-privacy"
                    className="text-left underline-offset-2 hover:text-primary hover:underline transition-colors"
                  >
                    {t("policyGdpr")}
                  </SpaLink>
                </li>
                <li><a href="/policies/payment-security" data-testid="footer-policy-payment-security" className="underline-offset-2 hover:text-primary hover:underline transition-colors">{t("policyPci")}</a></li>
                <li><a href="/policies/editorial-mission" data-testid="footer-policy-editorial-mission" className="underline-offset-2 hover:text-primary hover:underline transition-colors">{t("policyEditorialMission")}</a></li>
                <li><a href="/policies/editorial-standards" data-testid="footer-policy-editorial-standards" className="underline-offset-2 hover:text-primary hover:underline transition-colors">{t("policyEditorialStandards")}</a></li>
                <li><a href="/policies/staff-contributors" data-testid="footer-policy-staff-contributors" className="underline-offset-2 hover:text-primary hover:underline transition-colors">{t("policyStaffContributors")}</a></li>
                <li>
                  <SpaLink
                    to={{ view: "terms" }}
                    onNavigate={() => setView("terms")}
                    data-testid="footer-nav-terms"
                    className="text-left underline-offset-2 hover:text-primary hover:underline transition-colors"
                  >
                    {t("termsOfService")}
                  </SpaLink>
                </li>
                <li>
                  <a href="/cookie-policy" className="underline-offset-2 hover:text-primary hover:underline transition-colors">
                    Cookie Policy
                  </a>
                </li>
                <li>
                  <button
                    onClick={openCookiePreferences}
                    data-testid="footer-cookie-settings"
                    className="inline-flex items-center gap-1 text-left underline-offset-2 hover:text-primary hover:underline transition-colors"
                  >
                    <Cookie className="h-3 w-3" /> Cookie settings
                  </button>
                </li>
                <li>
                  <SpaLink
                    to={{ view: "accessibility" }}
                    onNavigate={() => setView("accessibility")}
                    data-testid="footer-nav-accessibility"
                    className="text-left underline-offset-2 hover:text-primary hover:underline transition-colors"
                  >
                    {t("accessibilityStatement")}
                  </SpaLink>
                </li>
                <li>
                  <SpaLink
                    to={{ view: "contact" }}
                    onNavigate={() => setView("contact")}
                    data-testid="footer-nav-contact"
                    className="text-left underline-offset-2 hover:text-primary hover:underline transition-colors"
                  >
                    {t("contactUs")}
                  </SpaLink>
                </li>
                <li>
                  <SpaLink
                    to={{ view: "trust" }}
                    onNavigate={() => setView("trust")}
                    data-testid="footer-nav-trust"
                    className="text-left underline-offset-2 hover:text-primary hover:underline transition-colors"
                  >
                    {t("trustCenter")}
                  </SpaLink>
                </li>
                <li>
                  <a href="/status" className="text-left underline-offset-2 hover:text-primary hover:underline transition-colors">
                    Platform status
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-12 border-t border-[var(--royal-300)]/10 pt-8" data-testid="footer-open-access-note">
            <h2 className="mb-4 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{whitelabel ? "Open access" : "Open access, standards and memberships"}</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4 lg:grid-cols-4">
              <a href="/policies/open-access" className="flex h-28 items-center justify-center rounded-xl border border-border bg-white p-3 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:h-32" aria-label={t("policyOpenAccess")}>
                <OpenAccessIcon className="h-16 sm:h-20" title="" />
              </a>
              <div className="flex h-28 items-center justify-center rounded-xl border border-border bg-white p-3 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:h-32">
                <CcLicenceBadge code={JOURNAL_IDENTITY.license} showLabel={false} large className="[&_img]:h-[46px] [&_img]:w-[132px] sm:[&_img]:h-[52px] sm:[&_img]:w-[150px]" />
              </div>
              {!whitelabel && (
                <a href="/policies/peer-review#responsible-research-assessment-dora" data-testid="footer-dora-badge" className="flex h-28 items-center justify-center rounded-xl border border-border bg-white p-3 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:h-32" aria-label="Signatory of DORA: our responsible research assessment statement">
                  <DoraSignatoryBadge className="h-20 w-20 sm:h-24 sm:w-24" />
                </a>
              )}
              {!whitelabel && (
                <a href="https://www.budapestopenaccessinitiative.org/sign/organization/" target="_blank" rel="noopener" data-testid="footer-boai-mark" className="flex h-28 items-center justify-center rounded-xl border border-border bg-white p-3 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:h-32" aria-label="Signatory of the Budapest Open Access Initiative (opens BOAI's list of organisation signatories)">
                  <BoaiSignatoryLogo className="h-14 sm:h-16" />
                </a>
              )}
              {!whitelabel && (
                <a href="https://mydata.org/participate/declaration/signatories/" target="_blank" rel="noopener" data-testid="footer-mydata-badge" className="flex h-28 items-center justify-center rounded-xl border border-border bg-white p-3 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:h-32" aria-label="MyData Declaration signatory (opens MyData's list of signatories)">
                  <MyDataSignatoryBadge className="h-16 sm:h-20 px-0 py-0" />
                </a>
              )}
              {!whitelabel && (
                <a href="https://www.publishersglobal.com/directory/supplier-profile/31559" target="_blank" rel="noopener" data-testid="footer-publishersglobal-mark" className="flex h-28 items-center justify-center rounded-xl border border-border bg-white p-3 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:h-32" aria-label="Approved member of the Publishers Global directory (opens our profile)">
                  <PublishersGlobalLogo className="h-auto w-full max-w-full px-3 py-3 sm:max-w-[13rem]" />
                </a>
              )}
              {!whitelabel && (
                <a href="https://www.refaad.com/" target="_blank" rel="noopener" data-testid="footer-refaad-mark" className="flex h-28 items-center justify-center rounded-xl border border-border bg-white p-3 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:h-32" aria-label="Official member institution of Refaad (opens refaad.com)">
                  <RefaadLogo className="max-w-full sm:max-w-[15rem]" />
                </a>
              )}
              {!whitelabel && (
                <a href="https://www.sustainablewebmanifesto.com/signatures/" target="_blank" rel="noopener" data-testid="footer-swm-mark" className="flex h-28 items-center justify-center rounded-xl border border-border bg-white p-3 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:h-32" aria-label="Signatory of the Sustainable Web Manifesto (opens the Manifesto's list of signatures)">
                  <SustainableWebSignatoryMark className="h-20 w-20 sm:h-24 sm:w-24" />
                </a>
              )}
            </div>
          </div>

          <div className="mt-8 flex flex-col items-start justify-between gap-3 border-t border-[var(--royal-300)]/10 pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center">
            {whitelabel ? (
              <p>
                © {new Date().getFullYear()} {branding.siteName || branding.tenantName}.{" "}
                {/* Fixed platform credit — not a branding setting, so tenants can't change or remove it. */}
                <a
                  href={branding.source === "portal" ? "/t/exit" : POWERED_BY_URL}
                  {...(branding.source === "portal" ? {} : { target: "_blank", rel: "noopener" })}
                  data-testid="powered-by"
                  className="underline-offset-2 hover:text-primary hover:underline"
                >
                  {POWERED_BY_CREDIT}
                </a>
              </p>
            ) : (
              <p>{t("copyright", { year: new Date().getFullYear() })}</p>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
}
