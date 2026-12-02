import type { Metadata, ResolvingMetadata } from "next";
import { notFound } from "next/navigation";
import { SpaShell } from "@/components/spa-shell";
import { stateForPath, viewDescription, VIEW_META } from "@/lib/spa-routes";
import { getCurrentTenant } from "@/lib/tenant";
import { APP_BASE_URL } from "@/lib/site";
import { SHARE_IMAGES } from "@/lib/share-image";
import { PLATFORM_FAQS } from "@/lib/faqs";
import { getOpenEditionIssue, openEditionCopyright, openEditionTitle } from "@/lib/open-edition";
import { ACADEMY, getAcademyCenter, type AcademyCenter } from "@/lib/academy";
import {
  ACADEMY_POLICIES, ACADEMY_POLICY_FRAMEWORK, academyPolicyDescription, academyPolicyPath, getAcademyPolicy,
  type AcademyPolicy,
} from "@/lib/academy-policies";
import {
  ACADEMY_COURSES, ACADEMY_COURSES_PATH, academyCoursePath, courseCode, courseDescription, courseImage, courseModules, getAcademyCourse,
  type CatalogCourse,
} from "@/lib/academy-courses";

/**
 * Every page of the single-page site other than "/" — /articles, /about,
 * /dashboard/profile, /magazines/<id> and so on (src/lib/spa-routes.ts).
 * Renders the same SpaShell as "/", opened on the view the URL names, so
 * direct visits, refreshes and shared links land on the right page.
 * Anything that isn't one of those paths is a real 404.
 */

type Props = {
  params: Promise<{ slug: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function pathOf(slug: string[]) {
  return "/" + slug.map((s) => {
    try {
      return encodeURIComponent(decodeURIComponent(s));
    } catch {
      return encodeURIComponent(s);
    }
  }).join("/");
}

function searchOf(sp: Record<string, string | string[] | undefined>) {
  const tab = sp.tab;
  return typeof tab === "string" ? `?tab=${encodeURIComponent(tab)}` : "";
}

export async function generateMetadata({ params }: Props, parent: ResolvingMetadata): Promise<Metadata> {
  const { slug } = await params;
  const route = stateForPath(pathOf(slug));
  if (!route) return {};
  const tenant = await getCurrentTenant().catch(() => null);
  const siteName = tenant && !tenant.isPlatform ? tenant.siteName || tenant.name : null;
  const base = (await parent).title?.absolute || siteName || "Eleventh Press International Publishing™";
  const openEdition = route.view === "magazineIssue" ? getOpenEditionIssue(route.magazineIssueId) : undefined;
  if (openEdition) {
    const title = `${openEdition.series}: ${openEditionTitle(openEdition)} — Magazines — ${base}`;
    const url = `${APP_BASE_URL}${pathOf(slug)}`;
    const images = [{ url: `${APP_BASE_URL}${openEdition.cover}`, alt: openEdition.coverAlt }];
    return {
      title,
      description: openEdition.description,
      alternates: { canonical: url },
      openGraph: { title, description: openEdition.description, url, type: "article", images },
      twitter: { card: "summary_large_image", title, description: openEdition.description, images },
    };
  }
  const center = route.view === "academyCenter" ? getAcademyCenter(route.academyCenterSlug) : undefined;
  if (center) {
    const title = `${center.name} — Academy — ${base}`;
    const description = centerDescription(center);
    const url = `${APP_BASE_URL}${pathOf(slug)}`;
    return {
      title,
      description,
      alternates: { canonical: url },
      openGraph: { title, description, url, images: SHARE_IMAGES },
      twitter: { card: "summary_large_image", title, description, images: SHARE_IMAGES },
    };
  }
  const course = route.view === "academyCourse" ? getAcademyCourse(route.academyCourseSlug) : undefined;
  if (course) {
    const title = `${course.title} — Academy — ${base}`;
    const description = courseDescription(course);
    const url = `${APP_BASE_URL}${academyCoursePath(course)}`;
    const images = [{ url: `${APP_BASE_URL}${courseImage(course)}`, width: 1600, height: 900, alt: course.title }];
    return {
      title,
      description,
      alternates: { canonical: url },
      openGraph: { title, description, url, images },
      twitter: { card: "summary_large_image", title, description, images },
    };
  }
  const policy = route.view === "academyPolicy" ? getAcademyPolicy(route.academyPolicySlug) : undefined;
  if (policy) {
    const title = `${policy.title} — Academy — ${base}`;
    const description = academyPolicyDescription(policy);
    const url = `${APP_BASE_URL}${pathOf(slug)}`;
    return {
      title,
      description,
      alternates: { canonical: url },
      openGraph: { title, description, url, type: "article", images: SHARE_IMAGES },
      twitter: { card: "summary_large_image", title, description, images: SHARE_IMAGES },
    };
  }
  const meta = VIEW_META[route.view];
  if (!meta) return { title: base, alternates: { canonical: `${APP_BASE_URL}${pathOf(slug)}` } };
  const description = viewDescription(meta.description, siteName);
  return {
    title: `${meta.title} — ${base}`,
    description,
    alternates: { canonical: `${APP_BASE_URL}${pathOf(slug)}` },
    robots: meta.index === false ? { index: false, follow: true } : undefined,
    openGraph: { title: `${meta.title} — ${base}`, description, url: `${APP_BASE_URL}${pathOf(slug)}`, images: SHARE_IMAGES },
    twitter: { card: "summary_large_image", title: `${meta.title} — ${base}`, description, images: SHARE_IMAGES },
  };
}

/** schema.org page type for each section page (WebPage otherwise). */
const PAGE_TYPES: Partial<Record<string, string>> = {
  about: "AboutPage",
  contact: "ContactPage",
  faqs: "FAQPage",
  browse: "CollectionPage",
  books: "CollectionPage",
  collections: "CollectionPage",
  authors: "CollectionPage",
  experts: "CollectionPage",
  magazines: "CollectionPage",
  podcasts: "CollectionPage",
  media: "CollectionPage",
  departments: "CollectionPage",
  resources: "CollectionPage",
  academy: "CollectionPage",
};

function centerDescription(center: AcademyCenter): string {
  return `${center.summary} ${center.focus.join(", ")}: open courses, masterclasses, educational resources, learning laboratories and professional development programs from the ${ACADEMY.name}.`;
}

/** WebPage + Home → Academy → Center breadcrumb for an Academy Center. */
function academyCenterJsonLd(center: AcademyCenter, path: string): string {
  const url = `${APP_BASE_URL}${path}`;
  const page = {
    "@type": "WebPage",
    "@id": `${url}#webpage`,
    url,
    name: center.name,
    description: centerDescription(center),
    inLanguage: "en",
    about: center.focus.map((name) => ({ "@type": "Thing", name })),
    isPartOf: { "@type": "WebSite", "@id": `${APP_BASE_URL}/#website`, url: `${APP_BASE_URL}/`, name: "Eleventh Press International Publishing™" },
    breadcrumb: { "@id": `${url}#breadcrumb` },
  };
  const breadcrumb = {
    "@type": "BreadcrumbList",
    "@id": `${url}#breadcrumb`,
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: `${APP_BASE_URL}/` },
      { "@type": "ListItem", position: 2, name: "Academy", item: `${APP_BASE_URL}/academy` },
      { "@type": "ListItem", position: 3, name: center.name, item: url },
    ],
  };
  return JSON.stringify({ "@context": "https://schema.org", "@graph": [page, breadcrumb] }).replace(/</g, "\\u003c");
}

const ACADEMY_PROVIDER = { "@type": "EducationalOrganization", name: ACADEMY.name, url: `${APP_BASE_URL}/academy` };

/** A course as a schema.org Course; the catalogue as an ItemList of them. Both with a breadcrumb. */
function academyCourseJsonLd(course: CatalogCourse | undefined): string {
  const catalogUrl = `${APP_BASE_URL}${ACADEMY_COURSES_PATH}`;
  const crumbs = [
    { "@type": "ListItem", position: 1, name: "Home", item: `${APP_BASE_URL}/` },
    { "@type": "ListItem", position: 2, name: "Academy", item: `${APP_BASE_URL}/academy` },
  ];
  if (!course) {
    const list = {
      "@type": "ItemList",
      "@id": `${catalogUrl}#courses`,
      name: "Flagship Courses",
      itemListElement: ACADEMY_COURSES.map((c, i) => ({ "@type": "ListItem", position: i + 1, url: `${APP_BASE_URL}${academyCoursePath(c)}`, name: c.title })),
    };
    const breadcrumb = { "@type": "BreadcrumbList", itemListElement: [...crumbs, { "@type": "ListItem", position: 3, name: "Flagship Courses", item: catalogUrl }] };
    return JSON.stringify({ "@context": "https://schema.org", "@graph": [list, breadcrumb] }).replace(/</g, "\\u003c");
  }
  const url = `${APP_BASE_URL}${academyCoursePath(course)}`;
  const centerUrl = `${APP_BASE_URL}/academy/${course.center.slug}`;
  const data = {
    "@type": "Course",
    "@id": `${url}#course`,
    url,
    name: course.title,
    courseCode: courseCode(course),
    description: course.description,
    educationalLevel: course.level,
    inLanguage: "en",
    isAccessibleForFree: true,
    provider: ACADEMY_PROVIDER,
    teaches: course.outcomes,
    syllabusSections: courseModules(course).map((m) => ({ "@type": "Syllabus", name: m.title, description: m.topics })),
    image: `${APP_BASE_URL}${courseImage(course)}`,
  };
  const breadcrumb = {
    "@type": "BreadcrumbList",
    itemListElement: [
      ...crumbs,
      { "@type": "ListItem", position: 3, name: course.center.name, item: centerUrl },
      { "@type": "ListItem", position: 4, name: course.title, item: url },
    ],
  };
  return JSON.stringify({ "@context": "https://schema.org", "@graph": [data, breadcrumb] }).replace(/</g, "\\u003c");
}

/**
 * Academy policies: the index as a CollectionPage listing every policy, a
 * policy as a WebPage with its version and dates; both with a Home →
 * Academy → Policies (→ policy) breadcrumb.
 */
function academyPolicyJsonLd(policy: AcademyPolicy | undefined): string {
  const indexUrl = `${APP_BASE_URL}${academyPolicyPath()}`;
  const url = policy ? `${APP_BASE_URL}${academyPolicyPath(policy.slug)}` : indexUrl;
  const site = { "@type": "WebSite", "@id": `${APP_BASE_URL}/#website`, url: `${APP_BASE_URL}/`, name: "Eleventh Press International Publishing™" };
  const page = policy
    ? {
        "@type": "WebPage",
        "@id": `${url}#webpage`,
        url,
        name: policy.title,
        description: academyPolicyDescription(policy),
        inLanguage: "en",
        version: ACADEMY_POLICY_FRAMEWORK.version,
        datePublished: ACADEMY_POLICY_FRAMEWORK.effectiveIso,
        publisher: { "@type": "Organization", name: ACADEMY.name },
        isPartOf: site,
        breadcrumb: { "@id": `${url}#breadcrumb` },
      }
    : {
        "@type": "CollectionPage",
        "@id": `${url}#webpage`,
        url,
        name: "Academy Policies",
        description: VIEW_META.academyPolicy?.description,
        inLanguage: "en",
        isPartOf: site,
        breadcrumb: { "@id": `${url}#breadcrumb` },
        mainEntity: {
          "@type": "ItemList",
          itemListElement: ACADEMY_POLICIES.map((p, i) => ({ "@type": "ListItem", position: i + 1, name: p.title, url: `${APP_BASE_URL}${academyPolicyPath(p.slug)}` })),
        },
      };
  const crumbs = [
    { "@type": "ListItem", position: 1, name: "Home", item: `${APP_BASE_URL}/` },
    { "@type": "ListItem", position: 2, name: "Academy", item: `${APP_BASE_URL}/academy` },
    { "@type": "ListItem", position: 3, name: "Policies", item: indexUrl },
    ...(policy ? [{ "@type": "ListItem", position: 4, name: policy.title, item: url }] : []),
  ];
  const breadcrumb = { "@type": "BreadcrumbList", "@id": `${url}#breadcrumb`, itemListElement: crumbs };
  return JSON.stringify({ "@context": "https://schema.org", "@graph": [page, breadcrumb] }).replace(/</g, "\\u003c");
}

/**
 * Structured data for an indexable section page: what kind of page it is,
 * which site it belongs to, and a Home → page breadcrumb (shown in place of
 * the bare URL in Google and Bing results). The FAQs page also carries its
 * questions and answers as FAQPage — on the official site only, since a
 * whitelabel tenant's FAQ copy is rewritten in its own name on the client.
 */
async function sectionJsonLd(path: string, view: string): Promise<string | null> {
  const meta = VIEW_META[view as keyof typeof VIEW_META];
  if (!meta || meta.index === false) return null;
  const tenant = await getCurrentTenant().catch(() => null);
  const whitelabel = !!tenant && !tenant.isPlatform;
  const siteName = whitelabel ? tenant.siteName || tenant.name : "Eleventh Press International Publishing™";
  const url = `${APP_BASE_URL}${path}`;
  const type = PAGE_TYPES[view] ?? "WebPage";
  const page: Record<string, unknown> = {
    "@type": type === "FAQPage" && whitelabel ? "WebPage" : type,
    "@id": `${url}#webpage`,
    url,
    name: meta.title,
    description: viewDescription(meta.description, whitelabel ? siteName : null),
    inLanguage: "en",
    isPartOf: { "@type": "WebSite", "@id": `${APP_BASE_URL}/#website`, url: `${APP_BASE_URL}/`, name: siteName },
    breadcrumb: { "@id": `${url}#breadcrumb` },
  };
  if (type === "FAQPage" && !whitelabel) {
    page.mainEntity = PLATFORM_FAQS.map(({ q, a }) => ({
      "@type": "Question",
      name: q,
      acceptedAnswer: { "@type": "Answer", text: a },
    }));
  }
  const breadcrumb = {
    "@type": "BreadcrumbList",
    "@id": `${url}#breadcrumb`,
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: `${APP_BASE_URL}/` },
      { "@type": "ListItem", position: 2, name: meta.title, item: url },
    ],
  };
  return JSON.stringify({ "@context": "https://schema.org", "@graph": [page, breadcrumb] }).replace(/</g, "\\u003c");
}

/** schema.org PublicationIssue for an Open Edition issue, listing its articles. */
function openEditionJsonLd(issue: NonNullable<ReturnType<typeof getOpenEditionIssue>>, path: string): string {
  const url = `${APP_BASE_URL}${path}`;
  const data = {
    "@context": "https://schema.org",
    "@type": "PublicationIssue",
    "@id": `${url}#issue`,
    url,
    name: openEditionTitle(issue),
    issueNumber: String(issue.issueNumber),
    datePublished: issue.publishedAt,
    description: issue.description,
    image: `${APP_BASE_URL}${issue.cover}`,
    isAccessibleForFree: true,
    encoding: { "@type": "MediaObject", contentUrl: `${APP_BASE_URL}${issue.pdf}`, encodingFormat: "application/pdf" },
    isPartOf: {
      "@type": "PublicationVolume",
      volumeNumber: String(issue.volume),
      isPartOf: { "@type": "Periodical", name: issue.series, publisher: { "@type": "Organization", name: "Eleventh Press International Publishing" } },
    },
    hasPart: issue.pieces.map((p) => ({
      "@type": "Article",
      headline: p.title,
      description: p.dek,
      url: `${url}#${p.slug}`,
      image: `${APP_BASE_URL}${p.image}`,
      author: p.reprint
        ? p.reprint.authors
          ? p.reprint.authors.split(/, | and /).map((name) => ({ "@type": "Person", name: name.replace(/^Dr /, "") }))
          : { "@type": "Organization", name: p.reprint.publisher }
        : { "@type": "Organization", name: "Eleventh Press Editorial Team" },
      ...(p.reprint
        ? { license: p.reprint.licence.url, isBasedOn: p.reprint.sourceUrl }
        : {
            // Originals are all rights reserved, not Creative Commons.
            copyrightHolder: { "@type": "Organization", name: "Eleventh Press International Publishing" },
            copyrightYear: issue.year,
            copyrightNotice: openEditionCopyright(issue.year),
          }),
    })),
  };
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export default async function SpaRoutePage({ params, searchParams }: Props) {
  const { slug } = await params;
  const path = pathOf(slug);
  const route = stateForPath(path, searchOf(await searchParams));
  if (!route) notFound();
  // Only a section's own URL (/about, /faqs …), not deeper views like /magazines/<id>.
  const openEdition = route.view === "magazineIssue" ? getOpenEditionIssue(route.magazineIssueId) : undefined;
  const center = route.view === "academyCenter" ? getAcademyCenter(route.academyCenterSlug) : undefined;
  const jsonLd = openEdition
    ? openEditionJsonLd(openEdition, path)
    : center
    ? academyCenterJsonLd(center, path)
    : route.view === "academyPolicy"
    ? academyPolicyJsonLd(getAcademyPolicy(route.academyPolicySlug))
    : route.view === "academyCourse" || route.view === "academyCourses"
    ? academyCourseJsonLd(route.view === "academyCourse" ? getAcademyCourse(route.academyCourseSlug) : undefined)
    : slug.length === 1 ? await sectionJsonLd(path, route.view).catch(() => null) : null;
  return (
    <>
      {/* A plain text child, not dangerouslySetInnerHTML: React writes <script>
          text verbatim (escaping any "</script"), and the JSON already has
          every "<" escaped as \u003c. */}
      {jsonLd ? <script type="application/ld+json">{jsonLd}</script> : null}
      <SpaShell initialRoute={route} />
    </>
  );
}
