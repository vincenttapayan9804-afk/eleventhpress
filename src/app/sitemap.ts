import type { MetadataRoute } from "next";
import { ensureCatalogue } from "@/lib/knowledge-directory-server";
import { POLICY_SLUGS } from "@/lib/policy-pages";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { requestBaseUrl, resolveTenantFromHeaders } from "@/lib/tenant";
import { withTenantRlsContext } from "@/lib/db-rls";
import { BLOGS, GUIDES } from "@/lib/resources-content";
import { OFFICIAL_FORMS } from "@/lib/forms";
import { MEDIA_STORIES, mediaStoryPath } from "@/lib/media/stories";
import { articlePath, SITEMAP_PATHS } from "@/lib/spa-routes";
import { OPEN_EDITION_ISSUES } from "@/lib/open-edition";
import { authorPath } from "@/lib/author-path";
import { parseAuthors } from "@/lib/article";
import { isSeedArticleTitle } from "@/lib/seed-content";
import { DIRECTORY_AREAS } from "@/lib/knowledge-directory";
import { DIRECTORY_COLLECTIONS } from "@/lib/directories/collections";
import { sitemapRecords } from "@/lib/directories/server";

// Next.js treats sitemap.ts as a static metadata route by default and
// tries to prerender it at build time — this environment (like the rest of
// this app) has no database reachable at build time, only at request time.
// Forcing dynamic rendering also happens to be the correct behavior here
// regardless: a sitemap listing published articles should always reflect
// what's live right now, not a snapshot frozen at the last deploy.
export const dynamic = "force-dynamic";

/**
 * Next.js's native sitemap convention — auto-served at /sitemap.xml.
 * Lists every URL search engines can actually resolve: the homepage and
 * every published article's real page (see src/app/article/[id]/page.tsx —
 * before that route existed, these URLs 404'd, so listing them here would
 * have actively pointed crawlers at dead links).
 *
 * Also lists the server-rendered Resources blog posts and guides
 * (src/app/resources/...) and the public pages of the single-page site
 * (/articles, /about, ... — src/lib/spa-routes.ts), each of which now has
 * its own URL.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const tenant = await resolveTenantFromHeaders(await headers());
  // Knowledge Directory listings that are live (suspended ones stay out of search).
  await ensureCatalogue();
  const listings = await db.opportunity
    .findMany({ where: { publishState: "PUBLISHED" }, select: { slug: true, updatedAt: true }, orderBy: { updatedAt: "desc" }, take: 5000 })
    .catch(() => []);
  const articles = await withTenantRlsContext(tenant?.id ?? null, (tx) =>
    tx.article.findMany({
      where: { status: "PUBLISHED" },
      select: {
        id: true,
        title: true,
        authors: true,
        publishedAt: true,
        // Latest correction/retraction notice: the article page changes when
        // one is issued, so it counts as the page's last modification.
        corrections: { select: { issuedAt: true }, orderBy: { issuedAt: "desc" }, take: 1 },
      },
      orderBy: { publishedAt: "desc" },
    })
  );

  // One public profile per author (src/app/authors/[slug]). The sample
  // articles from scripts/seed.ts don't count: their bylines are made-up
  // people with placeholder ORCID iDs, so an author listed only on those
  // gets no sitemap entry. Anyone who also has a real article keeps theirs.
  const authorPaths = [
    ...new Set(
      articles
        .filter((a) => !isSeedArticleTitle(a.title))
        .flatMap((a) => parseAuthors(a.authors).filter((x) => x.name).map((x) => authorPath(x)))
    ),
  ];

  // On a tenant's own domain every URL is under that domain, not eleventhpress.org.
  const base = await requestBaseUrl(tenant);

  return [
    // Same form as the home page's canonical URL (with the trailing slash).
    { url: `${base}/`, changeFrequency: "daily", priority: 1 },
    ...authorPaths.map((path) => ({ url: `${base}${path}`, changeFrequency: "weekly" as const, priority: 0.6 })),
    { url: `${base}/cookie-policy`, changeFrequency: "yearly", priority: 0.2 },
    ...POLICY_SLUGS.map((slug) => ({ url: `${base}/policies/${slug}`, changeFrequency: "yearly" as const, priority: 0.4 })),
    ...SITEMAP_PATHS.map((path) => ({
      url: `${base}${path}`,
      changeFrequency: (path === "/articles" ? "daily" : "monthly") as "daily" | "monthly",
      priority: path === "/articles" ? 0.9 : 0.5,
    })),
    // Open Edition magazine issues (platform only — Eleventh Press's own magazine).
    ...(tenant && !tenant.isPlatform ? [] : OPEN_EDITION_ISSUES).map((i) => ({
      url: `${base}/magazines/${i.id}`,
      lastModified: new Date(`${i.publishedAt}T00:00:00Z`),
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
    // Resources blog posts (platform only — they are Eleventh Press's own
    // editorial posts) and official guides (server-rendered pages).
    ...(tenant && !tenant.isPlatform ? [] : BLOGS).map((b) => ({
      url: `${base}/resources/blog/${b.slug}`,
      lastModified: new Date(`${b.dateModified}T00:00:00Z`),
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
    ...GUIDES.map((g) => ({
      url: `${base}/resources/guides/${g.slug}`,
      lastModified: new Date(`${g.effective}T00:00:00Z`),
      changeFrequency: "yearly" as const,
      priority: 0.7,
    })),
    // The Open International Knowledge Directory, its 15 area views and every live listing.
    { url: `${base}/directory`, lastModified: listings[0]?.updatedAt ?? new Date(), changeFrequency: "daily" as const, priority: 0.8 },
    { url: `${base}/directory/sources`, changeFrequency: "monthly" as const, priority: 0.4 },
    { url: `${base}/directories`, changeFrequency: "weekly" as const, priority: 0.7 },
    { url: `${base}/directories/sources`, changeFrequency: "monthly" as const, priority: 0.4 },
    { url: `${base}/directories/map`, changeFrequency: "weekly" as const, priority: 0.6 },
    ...DIRECTORY_COLLECTIONS.map((c) => ({ url: `${base}/directories/${c.key}`, changeFrequency: "weekly" as const, priority: 0.6 })),
    ...(await sitemapRecords(30_000)).map((e) => ({ url: `${base}/directories/${e.collection}/${e.slug}`, lastModified: e.updatedAt, changeFrequency: "monthly" as const, priority: 0.5 })),
    ...DIRECTORY_AREAS.map((a) => ({ url: `${base}/directory?area=${a.key}`, changeFrequency: "daily" as const, priority: 0.6 })),
    ...listings.map((l) => ({ url: `${base}/directory/${l.slug}`, lastModified: l.updatedAt, changeFrequency: "weekly" as const, priority: 0.6 })),
    ...OFFICIAL_FORMS.map((f) => ({
      url: `${base}/resources/forms/${f.slug}`,
      lastModified: new Date(`${f.effective}T00:00:00Z`),
      changeFrequency: "yearly" as const,
      priority: 0.6,
    })),
    // The platform newsroom's stories (server-rendered /media/<slug> pages).
    ...(tenant && !tenant.isPlatform
      ? []
      : MEDIA_STORIES.map((s) => ({
          url: `${base}${mediaStoryPath(s)}`,
          lastModified: new Date(`${s.dateModified}T00:00:00Z`),
          changeFrequency: (s.type === "NEWS" ? "weekly" : "monthly") as "weekly" | "monthly",
          priority: 0.7,
        }))),
    // Browse-by-date archive (src/app/archive): plain links to every article.
    { url: `${base}/archive`, changeFrequency: "daily" as const, priority: 0.8 },
    ...[...new Set(articles.filter((a) => a.publishedAt).map((a) => (a.publishedAt as Date).getUTCFullYear()))].map((y) => ({
      url: `${base}/archive/${y}`,
      changeFrequency: "weekly" as const,
      priority: 0.6,
    })),
    ...articles.map((a) => ({
      url: `${base}${articlePath(a.id, a.title)}`,
      lastModified: lastChanged(a.publishedAt, a.corrections[0]?.issuedAt),
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
  ];
}

/** The later of two dates (either may be missing). */
function lastChanged(...dates: Array<Date | null | undefined>): Date | undefined {
  const times = dates.filter((d): d is Date => d instanceof Date).map((d) => d.getTime());
  return times.length ? new Date(Math.max(...times)) : undefined;
}
