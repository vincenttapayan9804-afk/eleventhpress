"use client";

import { Fragment } from "react";
import { CommandPalette, SearchButton } from "@/components/command-palette";
import { NotificationBell } from "@/components/notification-bell";
import { SpaLink } from "@/components/spa-link";
import { useTranslations } from "next-intl";
import { useApp } from "@/lib/store";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Menu, LogOut, LayoutDashboard, ChevronDown } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { LanguageSwitcher } from "@/components/language-switcher";
import { ThemeToggle } from "@/components/theme-toggle";
import { SoundToggle } from "@/components/ui-sound";
import { useTenantBranding } from "@/lib/tenant-branding-context";
import { ACADEMY_CENTERS } from "@/lib/academy";
import type { RouteState } from "@/lib/spa-routes";

export function SiteHeader() {
  const { view, setView, user, logout, openDashboard, openAcademyCenter, openAcademyPolicy, academyCenterSlug, mobileNavOpen, setMobileNavOpen } = useApp();
  const branding = useTenantBranding();
  const t = useTranslations("nav");
  const tHeader = useTranslations("header");

  // The desktop bar holds six slots: Home, four dropdowns and Resources.
  // The same groups drive the mobile menu, with each group as a heading.
  type NavView = Parameters<typeof setView>[0];
  // An item is an SPA view, or a plain link (`href`) for server-rendered pages
  // such as the Cookie Policy. `section` starts a labelled block in the menu.
  // `center` makes the item an Academy Center page (/academy/<slug>).
  type NavItem = { label: string; view: NavView; href?: string; section?: string; center?: string };
  type NavGroup = { key: string; label: string; items: NavItem[]; active: boolean };
  const GROUPS: NavGroup[] = [
    {
      key: "publications",
      label: t("publications"),
      items: [
        { label: t("articles"), view: "browse" },
        { label: t("books"), view: "books" },
        { label: t("magazines"), view: "magazines" },
        { label: t("podcasts"), view: "podcasts" },
        { label: t("media"), view: "media" },
        { label: t("collections"), view: "collections" },
      ],
      active: ["browse", "books", "magazines", "magazineIssue", "podcasts", "media", "mediaPost", "collections"].includes(view),
    },
    {
      key: "people",
      label: t("people"),
      items: [
        { label: t("authors"), view: "authors" },
        { label: t("experts"), view: "experts" },
      ],
      active: ["authors", "authorProfile", "experts"].includes(view),
    },
    {
      key: "resources",
      label: t("resources"),
      items: [
        { label: t("resources"), view: "resources" },
        { label: t("knowledgeDirectory"), view: "resources", href: "/directory" },
        { label: t("globalDirectories"), view: "resources", href: "/directories" },
      ],
      active: view === "resources" || view === "resourcePage",
    },
    {
      key: "academy",
      label: t("academy"),
      items: [
        { label: t("academyOverview"), view: "academy" },
        { label: t("flagshipCourses"), view: "academyCourses" },
        ...ACADEMY_CENTERS.map((c, i) => ({
          label: c.name,
          view: "academyCenter" as NavView,
          center: c.slug,
          section: i === 0 ? t("academyCenters") : undefined,
        })),
        { label: t("policies"), view: "academyPolicy", section: t("sectionGovernance") },
      ],
      active: view === "academy" || view === "academyCenter" || view === "academyPolicy" || view === "academyCourses" || view === "academyCourse",
    },
    {
      key: "about",
      label: t("about"),
      items: [
        { label: t("aboutUs"), view: "about", section: t("sectionAbout") },
        { label: t("globalImpact"), view: "globalImpact" },
        { label: t("faqs"), view: "faqs" },
        { label: t("contact"), view: "contact" },
        { label: t("charter"), view: "charter", section: t("sectionGovernance") },
        { label: t("policies"), view: "policies" },
        { label: t("trust"), view: "trust" },
        { label: t("accessibility"), view: "accessibility" },
        { label: t("terms"), view: "terms", section: t("sectionLegal") },
        { label: t("privacy"), view: "privacy" },
        { label: t("cookies"), view: "home", href: "/cookie-policy" },
      ],
      active: ["about", "globalImpact", "faqs", "contact", "charter", "policies", "trust", "accessibility", "terms", "privacy"].includes(view),
    },
  ];

  // The Academy's Policies item always opens the policies index, not the last policy read.
  const routeOf = (item: NavItem): RouteState =>
    item.center
      ? { view: "academyCenter", academyCenterSlug: item.center }
      : item.view === "academyPolicy"
      ? { view: "academyPolicy", academyPolicySlug: null }
      : { view: item.view };
  const go = (item: NavItem) =>
    item.center ? openAcademyCenter(item.center) : item.view === "academyPolicy" ? openAcademyPolicy(null) : setView(item.view);
  const itemKey = (item: NavItem) => item.href ?? item.center ?? item.view;

  const initials = user?.fullName?.split(" ").map((s) => s[0]).slice(0, 2).join("") ?? "EP";

  return (
    <header className="sticky top-0 z-40 w-full">
      {/* Visitor opened a tenant's public portal link (/t/<slug>) on the
          official site — say whose platform this is and offer the way back. */}
      {branding.source === "portal" && (
        <div className="bg-primary px-4 py-1.5 text-center text-xs text-primary-foreground" data-testid="portal-banner">
          You&apos;re viewing the {branding.siteName || branding.tenantName} research platform ·{" "}
          <a href="/t/exit" className="font-medium underline underline-offset-2">
            Back to Eleventh Press
          </a>
        </div>
      )}
      {/* Glassmorphic header */}
      <div className="glass-strong border-b border-[var(--royal-300)]/15">
        <div className="mx-auto flex min-h-16 max-w-7xl items-center justify-between px-4 py-2 sm:px-6 lg:px-8">
          {/* Brand — was `hidden ... sm:flex`, so the name/tagline never
              rendered below 640px and only the logo mark showed on phones.
              Now always visible; the wrapper can shrink+truncate (instead
              of the whole button being flex-shrink-0) so on the tightest
              screens it degrades to an ellipsis rather than overflowing. */}
          <SpaLink to={{ view: "home" }} onNavigate={() => setView("home")} className="flex min-w-0 items-center gap-2.5 text-left group sm:gap-3">
            {branding.logoUrl ? (
              <img
                src={branding.logoUrl}
                alt={branding.siteName || tHeader("brandName")}
                className="h-9 w-auto max-w-[120px] flex-shrink-0 object-contain group-hover:scale-105 transition-transform duration-500"
                style={{ transitionTimingFunction: "var(--ease-luxury)" }}
              />
            ) : (
              <span className="wax-mark flex-shrink-0 group-hover:scale-105 transition-transform duration-500" style={{ transitionTimingFunction: "var(--ease-luxury)" }}>
                <span className="wax-mark-text">EP</span>
              </span>
            )}
            {/* Phones: the full name and tagline wrap (up to two lines each)
                rather than truncating, so the whole brand reads. sm+ has room
                for one line each. */}
            <span className="flex min-w-0 flex-col leading-tight">
              <span className="line-clamp-2 text-balance font-display text-[0.8rem] font-semibold leading-[1.15] text-foreground sm:line-clamp-none sm:truncate sm:text-base sm:leading-tight">
                {branding.siteName || tHeader("brandName")}
              </span>
              <span className="mt-0.5 line-clamp-2 text-balance text-[0.5rem] font-sans font-medium uppercase leading-[1.3] tracking-[0.1em] text-muted-foreground sm:mt-0 sm:line-clamp-none sm:truncate sm:text-[0.62rem] sm:leading-tight sm:tracking-[0.22em]">
                {branding.tagline || (branding.isPlatform ? tHeader("brandTagline") : "Research Platform")}
              </span>
            </span>
          </SpaLink>

          {/* Desktop nav */}
          <nav className="hidden min-w-0 flex-1 flex-wrap items-center justify-center gap-x-3.5 gap-y-1.5 px-2 xl:flex 2xl:gap-x-5">
            <SpaLink
              to={{ view: "home" }}
              onNavigate={() => setView("home")}
              data-active={view === "home"}
              className="nav-underline flex-shrink-0 whitespace-nowrap font-sans text-[0.83rem] font-medium text-foreground/80 hover:text-foreground transition-colors 2xl:text-sm"
            >
              {t("home")}
            </SpaLink>

            {GROUPS.map((group) =>
              group.items.length === 1 ? (
                <SpaLink
                  key={group.key}
                  to={{ view: group.items[0].view }}
                  onNavigate={() => setView(group.items[0].view)}
                  data-active={group.active}
                  data-testid={`nav-${group.items[0].view}`}
                  className="nav-underline flex-shrink-0 whitespace-nowrap font-sans text-[0.83rem] font-medium text-foreground/80 hover:text-foreground transition-colors 2xl:text-sm"
                >
                  {group.label}
                </SpaLink>
              ) : (
                <DropdownMenu key={group.key}>
                  <DropdownMenuTrigger
                    data-active={group.active}
                    data-testid={`nav-group-${group.key}`}
                    className="nav-underline flex flex-shrink-0 items-center gap-1 whitespace-nowrap font-sans text-[0.83rem] font-medium text-foreground/80 outline-none hover:text-foreground transition-colors 2xl:text-sm"
                  >
                    {group.label} <ChevronDown className="h-3 w-3" />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" className="min-w-52 border-border/60 bg-popover/[0.97] shadow-lg backdrop-blur-xl">
                    {group.items.map((item, i) => (
                      <Fragment key={itemKey(item)}>
                        {item.section && (
                          <>
                            {i > 0 && <DropdownMenuSeparator />}
                            <DropdownMenuLabel className="text-[0.65rem] font-bold uppercase tracking-wider text-foreground/80">
                              {item.section}
                            </DropdownMenuLabel>
                          </>
                        )}
                        <DropdownMenuItem asChild>
                          {item.href ? (
                            <a href={item.href} data-testid={`nav-${item.href.slice(1)}`}>
                              {item.label}
                            </a>
                          ) : (
                            <SpaLink
                              to={routeOf(item)}
                              onNavigate={() => go(item)}
                              data-testid={`nav-${item.center ?? item.view}`}
                              data-active={item.center ? view === "academyCenter" && academyCenterSlug === item.center : undefined}
                            >
                              {item.label}
                            </SpaLink>
                          )}
                        </DropdownMenuItem>
                      </Fragment>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              ),
            )}
            {user && (
              <SpaLink
                to={{ view: "dashboard" }}
                onNavigate={() => openDashboard("overview")}
                data-active={view === "dashboard"}
                className="nav-underline flex flex-shrink-0 items-center gap-1.5 whitespace-nowrap font-sans text-[0.83rem] font-medium text-foreground/80 hover:text-foreground transition-colors 2xl:text-sm"
              >
                <LayoutDashboard className="h-3.5 w-3.5" /> {t("dashboard")}
              </SpaLink>
            )}
          </nav>

          {/* Right side */}
          <div className="flex flex-shrink-0 items-center gap-1 sm:gap-2">
            <SearchButton />
            <CommandPalette />
            {user ? (
              <>
                <NotificationBell label={t("notifications")} />
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" className="flex items-center gap-2 pl-2 pr-3">
                      <Avatar className="h-7 w-7 border border-[var(--royal-300)]/30">
                        {user.avatarUrl && <AvatarImage src={user.avatarUrl} alt={user.fullName} className="object-cover" />}
                        <AvatarFallback className="bg-[var(--royal-100)] text-primary text-xs font-medium">
                          {initials}
                        </AvatarFallback>
                      </Avatar>
                      <span className="hidden text-sm font-medium sm:inline">
                        {user.fullName.split(" ").slice(-1)}
                      </span>
                      <Badge variant="outline" className="hidden text-[0.6rem] font-mono lg:inline border-[var(--royal-300)]/30">
                        {user.role.replace("_", " ")}
                      </Badge>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="glass-strong w-64">
                    <DropdownMenuLabel>
                      <div className="flex flex-col gap-0.5">
                        <span className="text-sm font-semibold">{user.fullName}</span>
                        <span className="text-xs text-muted-foreground">{user.email}</span>
                        <Badge variant="secondary" className="mt-1 w-fit text-[0.6rem]">
                          {user.role.replace("_", " ")}
                        </Badge>
                      </div>
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={() => openDashboard("overview")}>
                      <LayoutDashboard className="mr-2 h-4 w-4" /> {t("dashboard")}
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => logout()}>
                      <LogOut className="mr-2 h-4 w-4" /> {t("signOut")}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            ) : (
              <Button onClick={() => setView("login")} size="sm" className="btn-royal-glow hidden sm:inline-flex">
                {t("signIn")}
              </Button>
            )}

            {/* On phones these live in the menu sheet, so the header row
                keeps room for the full brand name, search, notifications and
                the account menu. */}
            <ThemeToggle className="hidden size-9 sm:inline-flex" />
            <SoundToggle className="hidden size-9 sm:inline-flex" />
            <LanguageSwitcher className="hidden sm:inline-flex" />

            {/* Mobile nav */}
            <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="size-11 sm:size-9 xl:hidden" aria-label={t("menu")}>
                  <Menu className="h-5 w-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="glass-strong w-72 overflow-y-auto pb-8">
                {/* Same brand lockup as the header bar (logo or EP wax seal,
                    full name, tagline), so the menu carries the official
                    branding rather than a bare text title. pr-10 keeps it
                    clear of the sheet's close button. */}
                <SheetHeader className="pr-10" data-testid="mobile-nav-brand">
                  <SpaLink
                    to={{ view: "home" }}
                    onNavigate={() => { setView("home"); setMobileNavOpen(false); }}
                    className="flex min-w-0 items-center gap-3 text-left"
                  >
                    {branding.logoUrl ? (
                      <img
                        src={branding.logoUrl}
                        alt=""
                        className="h-10 w-auto max-w-[110px] flex-shrink-0 object-contain"
                      />
                    ) : (
                      <span className="wax-mark flex-shrink-0" aria-hidden="true">
                        <span className="wax-mark-text">EP</span>
                      </span>
                    )}
                    <div className="flex min-w-0 flex-col leading-tight">
                      <SheetTitle className="text-balance font-display text-[0.95rem] font-semibold leading-[1.2] text-foreground">
                        {branding.siteName || tHeader("brandName")}
                      </SheetTitle>
                      <p className="mt-1 text-balance font-sans text-[0.55rem] font-medium uppercase leading-[1.35] tracking-[0.14em] text-muted-foreground">
                        {branding.tagline || (branding.isPlatform ? tHeader("brandTagline") : "Research Platform")}
                      </p>
                    </div>
                  </SpaLink>
                </SheetHeader>
                {/* Theme and sound switches sit at the top of the menu, where
                    they are always on screen; at the bottom they fell below
                    the fold of an unscrolled menu on phones. */}
                <div className="flex items-center gap-2 border-b border-border px-3 pb-3 sm:hidden">
                  <ThemeToggle className="size-11" />
                  <SoundToggle className="size-11" />
                  <LanguageSwitcher className="h-11" showLabel />
                </div>
                <nav className="mt-3 flex flex-col gap-1">
                  <SpaLink
                    to={{ view: "home" }}
                    onNavigate={() => { setView("home"); setMobileNavOpen(false); }}
                    className="rounded-md px-3 py-2 text-left font-sans text-sm font-medium hover:bg-[var(--royal-100)] transition-colors"
                  >
                    {t("home")}
                  </SpaLink>

                  {GROUPS.map((group) =>
                    group.items.length === 1 ? (
                      <SpaLink
                        key={group.key}
                        to={{ view: group.items[0].view }}
                        onNavigate={() => { setView(group.items[0].view); setMobileNavOpen(false); }}
                        className="rounded-md px-3 py-2 text-left font-sans text-sm font-medium hover:bg-[var(--royal-100)] transition-colors"
                      >
                        {group.label}
                      </SpaLink>
                    ) : (
                      <div key={group.key} className="flex flex-col gap-1">
                        <p className="mt-2 px-3 text-[0.65rem] font-semibold uppercase tracking-wider text-muted-foreground">
                          {group.label}
                        </p>
                        {group.items.map((item, i) => (
                          <Fragment key={itemKey(item)}>
                            {item.section && i > 0 && (
                              <p className="mt-1 px-3 pl-5 text-[0.6rem] font-bold uppercase tracking-wider text-foreground/80">
                                {item.section}
                              </p>
                            )}
                            {item.href ? (
                              <a
                                href={item.href}
                                onClick={() => setMobileNavOpen(false)}
                                className="rounded-md px-3 py-2 pl-5 text-left font-sans text-sm font-medium hover:bg-[var(--royal-100)] transition-colors"
                              >
                                {item.label}
                              </a>
                            ) : (
                              <SpaLink
                                to={routeOf(item)}
                                onNavigate={() => { go(item); setMobileNavOpen(false); }}
                                className="rounded-md px-3 py-2 pl-5 text-left font-sans text-sm font-medium hover:bg-[var(--royal-100)] transition-colors"
                              >
                                {item.label}
                              </SpaLink>
                            )}
                          </Fragment>
                        ))}
                      </div>
                    ),
                  )}
                  {user && (
                    <button
                      onClick={() => { openDashboard("overview"); setMobileNavOpen(false); }}
                      className="rounded-md px-3 py-2 text-left font-sans text-sm font-medium hover:bg-[var(--royal-100)] transition-colors"
                    >
                      {t("dashboard")}
                    </button>
                  )}
                  {!user && (
                    <button
                      onClick={() => { setView("login"); setMobileNavOpen(false); }}
                      className="mt-2 rounded-md bg-primary px-3 py-2 text-left font-sans text-sm font-medium text-primary-foreground"
                    >
                      {t("signIn")}
                    </button>
                  )}
                </nav>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </div>
    </header>
  );
}
