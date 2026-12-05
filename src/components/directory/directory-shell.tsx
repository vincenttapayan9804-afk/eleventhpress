"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/lib/store";
import { pathForState } from "@/lib/spa-routes";
import { I18nProvider } from "@/components/i18n-provider";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { Toaster } from "@/components/ui/sonner";

/**
 * Site chrome for the real, crawlable /directory pages. Like the Resources
 * pages, it marks Resources as the current section and hands navigation back
 * to the single-page site as soon as the visitor picks another destination.
 */
export function DirectoryPageShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  useEffect(() => {
    useApp.setState({ view: "resourcePage" });
    const unsubscribe = useApp.subscribe((s, prev) => {
      if (s.view !== prev.view && s.view !== "resourcePage") router.push(pathForState(s) ?? "/");
    });
    return () => {
      unsubscribe();
      if (useApp.getState().view === "resourcePage") useApp.setState({ view: "resources" });
    };
  }, [router]);

  return (
    <I18nProvider>
      <div className="flex min-h-dvh flex-col bg-background">
        <SiteHeader />
        <main id="main-content" className="flex-1">
          {children}
        </main>
        <SiteFooter />
        <Toaster richColors position="top-right" />
      </div>
    </I18nProvider>
  );
}
