"use client";
import { create } from "zustand";
import { leaveSessionWorkspace, announceSessionChange } from "./workspace-client";
import { persist } from "zustand/middleware";
import { apiFetch } from "./api-client";

export type ViewKey =
  | "home"
  | "browse"
  | "books"
  | "article"
  | "about"
  | "login"
  | "register"
  | "dashboard"
  | "resources"
  // A server-rendered /resources/blog|guides/... page is on screen (see
  // ResourcePageShell); the SPA under "/" never renders this view.
  | "resourcePage"
  // A server-rendered /authors/<slug> profile is on screen (AuthorProfileShell).
  | "authorProfile"
  | "collections"
  | "authors"
  | "experts"
  | "charter"
  | "faqs"
  | "policies"
  | "privacy"
  | "terms"
  | "accessibility"
  | "globalImpact"
  | "trust"
  | "contact"
  | "adminPortal"
  | "magazines"
  | "magazineIssue"
  | "podcasts"
  | "media"
  | "mediaPost"
  | "departments"
  | "department"
  | "academy"
  | "academyCenter"
  | "academyPolicy"
  | "academyCourses"
  | "academyCourse"
  | "pricing";

export type DashboardTab =
  | "overview"
  | "secondBrain"
  | "library"
  | "authorAnalytics"
  | "expertDashboard"
  | "profile"
  | "submit"
  | "myArticles"
  | "invoices"
  | "editorQueue"
  | "reviewerQueue"
  | "reviewerForm"
  | "indexing"
  | "counter"
  | "institutions"
  | "reader"
  | "application"
  | "distribution"
  | "myBooks"
  | "bookAcquisitions"
  | "magazines"
  | "podcasts"
  | "media"
  | "certificates"
  | "researchLab"
  | "researchLabActivity"
  | "benchmarking"
  | "boardIntelligence"
  | "reputationIntelligence"
  | "reviewerMarketplace"
  | "researchBoard"
  | "narration"
  | "researchIntegrity"
  | "admin"
  | "branding"
  | "team"
  | "tenants"
  | "departments"
  | "ethics"
  | "officialForms"
  | "ethicsReview"
  | "grants"
  | "myGrants"
  | "rankings"
  | "researchDashboard"
  | "researchAssistant"
  | "compliance"
  | "knowledgeDirectory"
  | "integrations";

interface SessionUser {
  id: string;
  email: string;
  fullName: string;
  role: string;
  // Only meaningful when role === "EXPERT" — see prisma/schema.prisma's
  // User.expertTier comment. CONTRIBUTOR | COUNCIL_MEMBER | null.
  expertTier?: string | null;
  affiliation?: string | null;
  expertise?: string | null;
  country?: string | null;
  orcid?: string | null;
  bio?: string | null;
  avatarUrl?: string | null;
  // Both populated by GET /api/auth/me's rehydration-on-mount call
  // (src/app/page.tsx) — undefined only in the brief window before that
  // first fetch resolves. src/components/mfa-gate.tsx and profile-tab.tsx's
  // 2FA confirm/disable handlers both read/write twoFactorEnabled here.
  twoFactorEnabled?: boolean;
  twoFactorMethod?: "TOTP" | "EMAIL";
  emailVerifiedAt?: string | null;
  // Whitelabel: the tenant this account belongs to, and whether an
  // administrator issued a temporary password that must be changed first.
  tenantId?: string | null;
  mustChangePassword?: boolean;
  workspace?: { tenantId: string; isPlatform: boolean } | null;
}

export type Locale = "en" | "es" | "fr" | "fil" | "zh-Hans";

interface AppState {
  // View routing (single-page)
  view: ViewKey;
  articleId: string | null;
  magazineIssueId: string | null;
  mediaPostId: string | null;
  departmentSlug: string | null;
  /** Center shown by the academyCenter view (src/lib/academy.ts). */
  academyCenterSlug: string | null;
  /** Policy shown by the academyPolicy view (src/lib/academy-policies.ts); null is the policies index. */
  academyPolicySlug: string | null;
  /** Course shown by the academyCourse view (src/lib/academy-courses.ts). */
  academyCourseSlug: string | null;
  dashboardTab: DashboardTab;
  /** Dashboard tab a signed-out visitor asked for (a /dashboard/... link),
   * opened once they sign in. */
  returnTab: DashboardTab | null;
  /** Plan chosen on the Pricing page, opened in the Reader tab's checkout. */
  pendingPlan: string | null;
  reviewId: string | null;
  /** Active tab of the Resources view, so returning from a blog post or
   * guide page lands back on the tab the reader came from. */
  resourcesTab: string;
  setView: (v: ViewKey) => void;
  openResources: (tab?: string) => void;
  openArticle: (id: string) => void;
  openMagazineIssue: (id: string) => void;
  openMediaPost: (id: string) => void;
  openDepartments: () => void;
  openDepartment: (slug: string) => void;
  openAcademyCenter: (slug: string) => void;
  openAcademyPolicy: (slug?: string | null) => void;
  openAcademyCourse: (slug: string) => void;
  openDashboard: (tab?: DashboardTab) => void;
  openReviewerForm: (reviewId: string) => void;

  // Auth — the session itself lives in an httpOnly cookie the browser
  // manages; `user` here is only the non-secret profile info the UI needs
  // to render (name/role/etc.), never the session token.
  user: SessionUser | null;
  setAuth: (user: SessionUser) => void;
  logout: () => void;

  // UI
  mobileNavOpen: boolean;
  setMobileNavOpen: (v: boolean) => void;

  // Admin portal gate
  adminVerified: boolean;
  setAdminVerified: (v: boolean) => void;
  openAdminPortal: () => void;

  // i18n
  locale: Locale;
  setLocale: (l: Locale) => void;
}

/** The dashboard tab to open after signing in (see AppState.returnTab). */
export function takeReturnTab(): DashboardTab {
  const tab = useApp.getState().returnTab;
  useApp.setState({ returnTab: null });
  return tab ?? "overview";
}

export const useApp = create<AppState>()(
  persist(
    (set) => ({
      view: "home",
      articleId: null,
      magazineIssueId: null,
      mediaPostId: null,
      departmentSlug: null,
      academyCenterSlug: null,
      academyPolicySlug: null,
      academyCourseSlug: null,
      dashboardTab: "overview",
      returnTab: null,
      pendingPlan: null,
      reviewId: null,
      resourcesTab: "trainings",
      setView: (v) => set({ view: v }),
      openResources: (tab) => set((s) => ({ view: "resources", resourcesTab: tab ?? s.resourcesTab })),
      openArticle: (id) => set({ view: "article", articleId: id }),
      openMagazineIssue: (id) => set({ view: "magazineIssue", magazineIssueId: id }),
      openMediaPost: (id) => set({ view: "mediaPost", mediaPostId: id }),
      openDepartments: () => set({ view: "departments" }),
      openDepartment: (slug) => set({ view: "department", departmentSlug: slug }),
      openAcademyCenter: (slug) => set({ view: "academyCenter", academyCenterSlug: slug }),
      openAcademyPolicy: (slug = null) => set({ view: "academyPolicy", academyPolicySlug: slug }),
      openAcademyCourse: (slug) => set({ view: "academyCourse", academyCourseSlug: slug }),
      openDashboard: (tab = "overview") =>
        set({ view: "dashboard", dashboardTab: tab }),
      openReviewerForm: (reviewId) =>
        set({ view: "dashboard", dashboardTab: "reviewerForm", reviewId }),

      user: null,
      setAuth: (user) => set({ user }),
      logout: () => {
        // Fire-and-forget: clears the httpOnly session cookie server-side
        // (client JS can't touch it directly). Local state clears
        // immediately regardless of whether this call succeeds. Uses
        // apiFetch (not a raw fetch) so the CSRF header is attached —
        // middleware.ts requires it on every mutating request now.
        apiFetch("/api/auth/logout", { method: "POST" })
          .catch(() => {})
          .finally(() => {
            // Other open tabs drop their signed-in view too.
            announceSessionChange();
            // Signing out of a tenant platform returns to the official site.
            leaveSessionWorkspace();
          });
        set({
          user: null,
          view: "home",
          dashboardTab: "overview",
        });
      },

      mobileNavOpen: false,
      setMobileNavOpen: (v) => set({ mobileNavOpen: v }),

      adminVerified: false,
      setAdminVerified: (v) => set({ adminVerified: v }),
      openAdminPortal: () => set({ view: "adminPortal" }),

      locale: "en",
      setLocale: (l) => set({ locale: l }),
    }),
    {
      name: "epip-session",
      partialize: (s) => ({ user: s.user, locale: s.locale }) as any,
    }
  )
);
