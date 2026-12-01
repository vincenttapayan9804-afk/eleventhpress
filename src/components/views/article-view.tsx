"use client";

import { RELATION_LABELS } from "@/lib/scholarly-links";
import { FigureZoom } from "@/components/figure-zoom";
import { BoaiSignatoryLogo, CcLicenceBadge, DoraSignatoryBadge, OpenAccessIcon, OrcidIcon } from "@/components/badges/open-badges";
import { AiLabel } from "@/components/ai-label";
import { isWhitelabel, useTenantBranding } from "@/lib/tenant-branding-context";
import { articlePath } from "@/lib/spa-routes";
import { ReaderToolsCard, HighlightCapture } from "@/components/article-reader-tools";
import { ArticleDiscussion } from "@/components/article-discussion";
import { authorPath } from "@/lib/author-path";
import { realDoi } from "@/lib/real-doi";
import { useEffect, useState } from "react";
import type { LucideIcon } from "lucide-react";
import { useApp } from "@/lib/store";
import { articlePdfPath, scholarDate } from "@/lib/scholar-meta";
import { apiFetch } from "@/lib/api-client";
import { ArticleDetail } from "@/lib/types";
import { DISCIPLINE_COLORS, parseAuthors, parseFunders, CORRECTION_TYPE_LABELS, CorrectionType } from "@/lib/article";
import { DOI_REGISTRAR, JOURNAL_IDENTITY } from "@/lib/site";
import { attentionMetricsConfigured } from "@/lib/attention-metrics";
import { AltmetricBadge, PlumXBadge } from "@/components/attention-badges";
import { buildBibTeX, buildRis, buildWikidataQuickStatements, coinsSpanProps } from "@/lib/citation-export";
import { CITATION_STYLES, formatCitationStyle, type CitationStyleId } from "@/lib/citation-styles";
import { MetricsBarChart3D, MetricsFillGauge3D } from "@/components/three-d/lazy";
import { ReaderPresenceBadge } from "@/components/article/reader-presence-badge";
import { ArticleNarrationCard } from "@/components/article/article-narration-card";
import { GalleyTranslationPanel } from "@/components/article/galley-translation-panel";
import { ArticleChatPanel } from "@/components/article/article-chat-panel";
import { PdfPreview } from "@/components/pdf-preview";
import { ResearchVisualButton, researchVisualUrl, type ResearchVisualKind } from "@/components/article/research-visual-button";
import { IconChip } from "@/components/icon-chip";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { DataTableChart, type DataTableChartTable } from "@/components/data-tables/data-table-chart";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  ArrowLeft,
  Quote,
  Eye,
  Download,
  Share2,
  FileText,
  BookText,
  ExternalLink,
  Database,
  Loader2,
  CheckCircle2,
  Calendar,
  Library,
  Landmark,
  ShieldCheck,
  BadgeCheck,
  Rss,
  Globe,
  Tag,
  MessageSquare,
  ThumbsUp,
  ThumbsDown,
  AlertTriangle,
  Globe2,
  Lock,
  FileCode,
  Printer,
  Users,
  Scale,
  LayoutDashboard,
  GraduationCap,
  Presentation,
  Image as ImageIcon,
  Network,
} from "lucide-react";
import { toast } from "sonner";

interface CitationMetrics {
  available: boolean;
  reason?: "no_doi" | "not_indexed";
  citedByCount?: number;
  publicationYear?: number | null;
  percentileYearMin?: number | null;
  percentileYearMax?: number | null;
}

interface ReviewHistoryData {
  enabled: boolean;
  published?: boolean;
  message?: string;
  articleTitle?: string;
  reviews?: {
    reviewerNumber: number;
    overallScore: number | null;
    recommendation: string | null;
    confidence: number | null;
    commentsToAuthor: string | null;
    completedAt: string | null;
  }[];
  authorResponses?: { id: string; content: string; createdAt: string; authorName: string }[];
  decisionLetters?: { id: string; decision: string; letterBody: string | null; publishedAt: string | null; editorName: string }[];
  reviewReportDoi?: string | null;
  reviewReportDepositedAt?: string | null;
  communityReviews?: CommunityReview[];
}

interface CommunityReview {
  id: string;
  channel: string;
  channelLabel: string;
  channelDescription?: string;
  sourceType: string;
  externalUrl: string;
  reviewerName: string | null;
  excerpt: string | null;
  recommendation: string | null;
  postedAt: string | null;
}

/** Concise, honest reads on each Metrics-tab number — never a claim the
 * underlying data can't actually support. Citation percentile framing
 * mirrors OpenAlex's own cited_by_percentile_year (real, live, only present
 * once OpenAlex has computed it — never estimated locally). */
function citationInterpretation(m: CitationMetrics | null): string {
  if (!m) return "Loading live citation data from OpenAlex…";
  if (!m.available) {
    return m.reason === "no_doi"
      ? "No DOI registered yet — citation tracking begins once one is minted."
      : "Not yet indexed in OpenAlex — citation counts typically catch up as citing works are published and indexed elsewhere.";
  }
  if (m.percentileYearMin != null && m.percentileYearMax != null) {
    return `Top ${100 - m.percentileYearMax}–${100 - m.percentileYearMin}% of works published in ${m.publicationYear}, per OpenAlex's live citation index.`;
  }
  return `${m.citedByCount} citation${m.citedByCount === 1 ? "" : "s"} recorded in OpenAlex's live index; a year-cohort percentile isn't computed for this work yet.`;
}

function downloadRateText(downloads: number, views: number): string {
  if (views <= 0) return "PDF downloads recorded since publication.";
  const rate = Math.round((downloads / views) * 100);
  return `${Math.min(rate, 100)}% of page views went on to download the full-text PDF.`;
}

/** In-corpus similarity thresholds — the exact >=40 / >=15 cutoffs already
 * used to color-code this same score in the editor-facing manuscript-checks
 * panel (src/components/dashboard/manuscript-checks-panel.tsx), reused here
 * rather than inventing a second set of numbers. */
function similarityRiskBand(score: number): { label: string; color: string } {
  if (score >= 40) return { label: "flagged for editorial review", color: "#e11d48" };
  if (score >= 15) return { label: "moderate overlap", color: "#d97706" };
  return { label: "low overlap", color: "#059669" };
}

export function ArticleView() {
  const { articleId, setView, openArticle, user, locale } = useApp();
  const articleBranding = useTenantBranding();
  const [article, setArticle] = useState<ArticleDetail | null>(null);
  const [showOriginalAbstract, setShowOriginalAbstract] = useState(false);
  const [related, setRelated] = useState<(ArticleDetail & { whyRelated?: string })[]>([]);
  const [loading, setLoading] = useState(true);
  const [citationFormat, setCitationFormat] = useState<CitationStyleId | "bibtex" | "ris" | "wikidata">("apa");
  const [publicReviews, setPublicReviews] = useState<any[] | null>(null);
  const [openReviewStatus, setOpenReviewStatus] = useState<{ openReview: boolean; published: boolean } | null>(null);
  const [reviewHistory, setReviewHistory] = useState<ReviewHistoryData | null>(null);
  const [corrections, setCorrections] = useState<any[]>([]);
  const [references, setReferences] = useState<any[]>([]);
  const [bodyHtml, setBodyHtml] = useState<string | null>(null);
  // Figures in the article body open in a zoom viewer (IIIF manifest: /api/iiif/article/<id>/manifest).
  const [zoomFig, setZoomFig] = useState<{ src: string; label: string } | null>(null);
  /** Makes every figure in the article body keyboard-focusable and labelled as a zoom button (idempotent). */
  const enhanceFigures = (root: HTMLDivElement | null) => {
    if (!root) return;
    root.querySelectorAll("img").forEach((img, i) => {
      if (img.dataset.zoom) return;
      const caption = img.closest("figure")?.querySelector("figcaption")?.textContent?.trim();
      const label = caption || img.alt || `Figure ${i + 1}`;
      img.dataset.zoom = label;
      img.tabIndex = 0;
      img.setAttribute("role", "button");
      img.setAttribute("aria-label", `Zoom: ${label}`);
      img.style.cursor = "zoom-in";
    });
  };
  const openFigure = (target: EventTarget | null) => {
    const img = target instanceof HTMLImageElement ? target : null;
    if (img?.dataset.zoom) setZoomFig({ src: img.currentSrc || img.src, label: img.dataset.zoom });
  };
  const [citationMetrics, setCitationMetrics] = useState<CitationMetrics | null>(null);
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState<string | null>(null);
  const canIssueCorrection = !!user && ["EDITOR", "ASSOCIATE_EDITOR", "SUPER_ADMIN"].includes(user.role);

  useEffect(() => {
    if (!articleId) {
      setView("browse");
      return;
    }
    setLoading(true);
    setPublicReviews(null);
    setOpenReviewStatus(null);
    setReviewHistory(null);
    setBodyHtml(null);
    apiFetch<ArticleDetail>(`/api/articles/${articleId}`, document.referrer ? { headers: { "X-Source-Referrer": document.referrer.slice(0, 300) } } : undefined)
      .then((a) => {
        setArticle(a);
        // Show the readable /article/<title>--<id> address (spa-routes.ts).
        if (window.location.pathname.startsWith("/article/")) {
          const readable = articlePath(a.id, a.title);
          if (window.location.pathname !== readable) window.history.replaceState(null, "", readable);
        }
        // Fetch correction/retraction history
        apiFetch<{ corrections: any[] }>(`/api/articles/${articleId}/corrections`)
          .then((r) => setCorrections(r.corrections || []))
          .catch(() => setCorrections([]));
        // Fetch references
        apiFetch<{ references: any[] }>(`/api/articles/${articleId}/references`)
          .then((r) => setReferences(r.references || []))
          .catch(() => setReferences([]));
        // Fetch the manuscript's real body content (extracted/converted at
        // publish time) for inline display — replaces fabricated filler.
        apiFetch<{ bodyHtml: string | null }>(`/api/articles/${articleId}/body`)
          .then((r) => setBodyHtml(r.bodyHtml))
          .catch(() => setBodyHtml(null));
        // Fetch related — real embedding-similarity ranking (src/lib/
        // manuscript-checks.ts's getSimilarArticles()), not a same-
        // discipline lookup. Falls back to the discipline lookup only if
        // the article has no embedding yet (e.g. indexing hasn't caught
        // up), so the section still has content rather than staying empty.
        apiFetch<{ items: (ArticleDetail & { whyRelated?: string })[] }>(`/api/articles/${articleId}/similar?limit=3`)
          .then(({ items }) => {
            if (items.length > 0) {
              setRelated(items);
            } else {
              apiFetch<{ items: ArticleDetail[] }>(
                `/api/articles?discipline=${encodeURIComponent(a.discipline)}&pageSize=4`
              ).then(({ items: fallback }) => {
                setRelated(fallback.filter((i) => i.id !== a.id).slice(0, 3));
              });
            }
          })
          .catch(() => {});
        // Fetch public reviews (open peer review)
        apiFetch<any>(`/api/articles/${articleId}/reviews`)
          .then((r) => {
            setOpenReviewStatus({ openReview: r.openReview, published: r.published });
            if (r.openReview && r.published && r.reviews) {
              setPublicReviews(r.reviews);
            }
          })
          .catch(() => {
            // 403 means article isn't open-review — that's fine
          });
        // Fetch the transparent, anonymized Review History (independent
        // of the signed open-review fetch above).
        apiFetch<ReviewHistoryData>(`/api/articles/${articleId}/review-history`)
          .then((r) => setReviewHistory(r))
          .catch(() => setReviewHistory(null));
        // Fetch live "Comparative Citation Analysis" (real OpenAlex data,
        // not the DB-cached mock-turned-real field) for this one article.
        setCitationMetrics(null);
        apiFetch<CitationMetrics>(`/api/articles/${articleId}/citation-metrics`)
          .then((r) => setCitationMetrics(r))
          .catch(() => setCitationMetrics(null));
      })
      .catch(() => toast.error("Failed to load article"))
      .finally(() => setLoading(false));
  }, [articleId]);

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12">
        <div className="h-96 animate-pulse rounded-md bg-muted/30" />
      </div>
    );
  }

  if (!article) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-24 text-center">
        <p className="font-display text-2xl">Article not found</p>
        <Button className="mt-4" onClick={() => setView("browse")}>
          Back to browse
        </Button>
      </div>
    );
  }

  const authors = parseAuthors(article.authors);
  const funders = parseFunders(article.funders);
  const keywords = article.keywords.split(",").map((k) => k.trim()).filter(Boolean);
  const keyTakeaways: string[] = article.keyTakeaways ? (() => { try { return JSON.parse(article.keyTakeaways); } catch { return []; } })() : [];
  const citationExportable = {
    title: article.title,
    authors: article.authors,
    publishedAt: article.publishedAt,
    doi: article.doi,
    journalName: article.journalName,
    journalIssn: article.journalIssn,
    volume: article.volume,
    issueNumber: article.issueNumber,
    year: article.year,
  };
  const bibtex = buildBibTeX(citationExportable);
  const ris = buildRis(citationExportable);
  const wikidataQuickStatements = buildWikidataQuickStatements(citationExportable);
  const coins = coinsSpanProps(citationExportable);
  const citationPreview =
    citationFormat === "bibtex"
      ? bibtex
      : citationFormat === "ris"
        ? ris
        : citationFormat === "wikidata"
          ? wikidataQuickStatements
          : formatCitationStyle(citationExportable, citationFormat);
  const citationFormatLabel =
    citationFormat === "bibtex"
      ? "BibTeX"
      : citationFormat === "ris"
        ? "RIS"
        : citationFormat === "wikidata"
          ? "Wikidata (QuickStatements)"
          : CITATION_STYLES.find((s) => s.id === citationFormat)?.label ?? "APA";

  // AI-assisted abstract translation (Phase 5b) — only ever shows a
  // translation that was actually produced by the LLM (never the English
  // fallback presented as if it were translated; see translateAbstract's
  // doc comment in src/lib/manuscript-checks.ts).
  const abstractTranslations: Record<string, string> = article.abstractTranslations
    ? JSON.parse(article.abstractTranslations)
    : {};
  const translatedAbstract = locale !== "en" ? abstractTranslations[locale] : undefined;
  const displayAbstract = translatedAbstract && !showOriginalAbstract ? translatedAbstract : article.abstract;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ScholarlyArticle",
    headline: article.title,
    description: article.abstract,
    author: authors.map((a) => ({
      "@type": "Person",
      name: a.name,
      affiliation: { "@type": "Organization", name: a.affiliation },
      ...(a.orcid ? { identifier: `https://orcid.org/${a.orcid}` } : {}),
    })),
    datePublished: article.publishedAt,
    keywords: keywords.join(", "),
    isPartOf: {
      "@type": "PublicationIssue",
      isPartOf: {
        "@type": "PublicationVolume",
        volumeNumber: article.volume,
        isPartOf: {
          "@type": "Periodical",
          name: article.journalName,
          issn: article.journalIssn,
        },
      },
      issueNumber: article.issueNumber,
    },
    publisher: {
      "@type": "Organization",
      name: article.publisher,
    },
    identifier: article.doi ? `https://doi.org/${article.doi}` : undefined,
    // Real platform-wide policy (every article here is CC BY 4.0 by
    // default — see src/lib/watermark.ts, crossref.ts, galley.ts, which
    // already embed this same license everywhere else), not a fabricated
    // claim. Both properties are what Google Scholar/Dataset Search and
    // OA-aggregators (OpenAIRE, BASE) actually key their "open access"
    // badge detection on.
    license: "https://creativecommons.org/licenses/by/4.0/",
    isAccessibleForFree: true,
    url: article.doi ? `https://doi.org/${article.doi}` : undefined,
    ...(funders.length > 0
      ? { funder: funders.map((f) => ({ "@type": "Organization", name: f.name })) }
      : {}),
    interactionStatistic: [
      { "@type": "InteractionCounter", interactionType: "https://schema.org/ReadAction", userInteractionCount: article.views },
      { "@type": "InteractionCounter", interactionType: "https://schema.org/DownloadAction", userInteractionCount: article.downloads },
    ],
    inLanguage: "en",
  };

  function copyCitation() {
    navigator.clipboard.writeText(citationPreview);
    toast.success("Citation copied", { description: `${citationFormatLabel} format` });
  }

  return (
    <article className="page-enter mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Inject JSON-LD */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <HeadMetas article={article} authors={authors} />

      {/* Back */}
      <Button variant="ghost" size="sm" onClick={() => setView("browse")} className="mb-6 text-muted-foreground hover:text-primary">
        <ArrowLeft className="mr-1.5 h-4 w-4" /> Back to browse
      </Button>

      {/* Correction / retraction banner */}
      {article.integrityStatus && article.integrityStatus !== "NORMAL" && (
        <IntegrityBanner status={article.integrityStatus} corrections={corrections} />
      )}

      {/* Editor-only: issue a correction/retraction */}
      {canIssueCorrection && article.status === "PUBLISHED" && (
        <div className="mb-4 flex justify-end">
          <IssueCorrectionDialog
            articleId={article.id}
            onIssued={(updated, newCorrections) => {
              setArticle((prev) => (prev ? { ...prev, integrityStatus: updated } : prev));
              setCorrections(newCorrections);
            }}
          />
        </div>
      )}

      {/* Premium Header */}
      <header className="@container border-b border-[var(--royal-300)]/15 pb-8">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Badge variant="outline" className="border-[var(--royal-300)]/30 bg-[var(--royal-100)] text-primary">
            {article.discipline}
          </Badge>
          <Badge variant="outline" className="border-[var(--royal-300)]/20 bg-muted text-muted-foreground">
            {article.reviewModel.replace("_", "-")}
          </Badge>
          {article.status === "PUBLISHED" && (
            <>
              <span className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-1.5 py-0.5 text-[0.65rem] font-medium text-foreground/80" data-testid="open-access-mark">
                <OpenAccessIcon title="" /> Open access
              </span>
              <CcLicenceBadge code={JOURNAL_IDENTITY.license} />
              {/* DORA is Eleventh Press's own commitment, so white-label journals never show it. */}
              {!isWhitelabel(articleBranding) && (
                <a
                  href="/policies/peer-review#responsible-research-assessment-dora"
                  data-testid="article-dora-header-badge"
                  title="Eleventh Press is a signatory of DORA. Read our research assessment statement."
                  className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background py-0.5 pl-0.5 pr-2 text-[0.65rem] font-medium text-foreground/80 hover:border-primary/40"
                >
                  <DoraSignatoryBadge className="h-8 w-8" />
                  Signatory of DORA
                </a>
              )}
              {/* BOAI signature is Eleventh Press's own, so white-label journals never show it. */}
              {!isWhitelabel(articleBranding) && (
                <a
                  href="https://www.budapestopenaccessinitiative.org/sign/organization/"
                  target="_blank"
                  rel="noopener"
                  data-testid="article-boai-header-badge"
                  title="Eleventh Press is a signatory of the Budapest Open Access Initiative."
                  className="inline-flex items-center rounded-md border border-border bg-background p-0.5 hover:border-primary/40"
                >
                  <BoaiSignatoryLogo className="h-7" />
                </a>
              )}
            </>
          )}
          {openReviewStatus?.openReview && (
            <Badge variant="outline" className="border-emerald-300 bg-emerald-50 text-emerald-700 gap-1">
              <Globe2 className="h-3 w-3" /> Open peer review
            </Badge>
          )}
          {article.hasCompletedReview && (
            isWhitelabel(articleBranding) ? (
              <Badge variant="outline" className="border-amber-300 bg-amber-50 text-amber-700 gap-1">
                <BadgeCheck className="h-3 w-3" /> Peer-reviewed
              </Badge>
            ) : (
              <a href="/policies/peer-review" data-testid="article-peer-reviewed" title="Read our peer-review policy" className="inline-flex">
                <Badge variant="outline" className="border-amber-300 bg-amber-50 text-amber-700 gap-1 hover:border-amber-500">
                  <BadgeCheck className="h-3 w-3" /> Peer-reviewed
                </Badge>
              </a>
            )
          )}
          <span className="font-mono text-[0.65rem] text-muted-foreground">
            DOI: {article.doi} · Status: {article.status}
          </span>
        </div>
        <h1 className="mt-4 font-display text-3xl font-semibold leading-tight sm:text-4xl">
          {article.title}
        </h1>

        {/* Authors */}
        <div className="mt-5 flex flex-wrap gap-x-6 gap-y-3">
          {authors.map((a, i) => (
            <div key={i} className="flex items-start gap-2">
              <Avatar className="h-9 w-9 border border-primary/20">
                {article.authorAvatars?.[i] && (
                  <AvatarImage src={article.authorAvatars[i]!} alt={a.name} className="object-cover" />
                )}
                <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">
                  {a.name.split(" ").map((p) => p[0]).slice(-2).join("")}
                </AvatarFallback>
              </Avatar>
              <div>
                <a href={authorPath(a)} className="font-sans text-sm font-medium leading-tight hover:text-primary hover:underline">
                  {a.name}
                </a>
                <p className="text-xs text-muted-foreground">
                  {a.affiliation}
                  {a.rorId && (
                    <>
                      {" · "}
                      <a
                        href={`https://ror.org/${a.rorId}`}
                        target="_blank"
                        rel="noreferrer"
                        className="underline decoration-dotted underline-offset-2 hover:text-primary"
                      >
                        ROR
                      </a>
                    </>
                  )}
                </p>
                {a.orcid && (
                  <a
                    href={`https://orcid.org/${a.orcid}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-mono text-[0.65rem] text-primary hover:underline"
                    aria-label={`ORCID iD ${a.orcid}`}
                  >
                    <OrcidIcon className="h-3.5 w-3.5" />
                    https://orcid.org/{a.orcid}
                  </a>
                )}
                {a.creditRoles && a.creditRoles.length > 0 && (
                  <p className="mt-0.5 max-w-[16rem] text-[0.65rem] text-muted-foreground">
                    {a.creditRoles.join(", ")}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Meta bar */}
        <div className="mt-6 grid grid-cols-2 gap-3 text-xs @sm:grid-cols-4">
          <MetaTile icon={Calendar} label="Published" value={article.publishedAt ? new Date(article.publishedAt).toLocaleDateString("en-GB", { year: "numeric", month: "short", day: "numeric" }) : "—"} />
          <MetaTile icon={Library} label="Volume / Issue" value={article.volume ? `Vol. ${article.volume}, Iss. ${article.issueNumber}` : "—"} />
          <MetaTile
            icon={Quote}
            label="Citations"
            value={citationMetrics ? (citationMetrics.available ? String(citationMetrics.citedByCount) : "Not yet indexed") : "…"}
          />
          <MetaTile icon={Eye} label="Views" value={String(article.views)} />
        </div>

        <ReaderPresenceBadge articleId={article.id} />
      </header>

      {/* Body */}
      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[1fr_280px]">
        {/* Main column */}
        <div className="min-w-0">
          <Tabs defaultValue="article" className="w-full">
            {/* Horizontally-scrollable on narrow viewports instead of a
                fixed equal-width grid — a dynamic 5-7 column grid clips tab
                labels ("Ask this paper", "Review History") on phones. */}
            <TabsList className="tabslist-fade-mask flex w-full items-center justify-start gap-1 overflow-x-auto [&>*]:shrink-0">
              <TabsTrigger value="article">Article</TabsTrigger>
              <TabsTrigger value="metrics">Metrics</TabsTrigger>
              <TabsTrigger value="supplemental">Supplemental</TabsTrigger>
              <TabsTrigger value="cite">Cite</TabsTrigger>
              <TabsTrigger value="chat">Ask this paper</TabsTrigger>
              {openReviewStatus?.openReview && (
                <TabsTrigger value="reviews">Peer review</TabsTrigger>
              )}
              {reviewHistory?.enabled && (
                <TabsTrigger value="review-history">Review History</TabsTrigger>
              )}
            </TabsList>

            <TabsContent value="article" className="mt-6">
              <div className="prose prose-stone max-w-none">
                {/* Enterprise-Grade Formatting: every Expert Insight opens
                    with a mandatory 5-bullet Key Takeaways box, before the
                    abstract, per the Publication Charter. */}
                {article.contentType === "EXPERT_INSIGHT" && keyTakeaways.length > 0 && (
                  <div className="not-prose rounded-md border border-primary/20 bg-primary/5 p-4">
                    <p className="eyebrow mb-2">Key Takeaways</p>
                    <ul className="space-y-1.5">
                      {keyTakeaways.map((k, i) => (
                        <li key={i} className="flex gap-2 text-sm leading-relaxed text-foreground/85">
                          <span className="mt-0.5 text-primary">•</span> {k}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="flex items-center justify-between gap-3 not-prose">
                  <h2 className="font-display text-xl font-semibold">Abstract</h2>
                  {translatedAbstract && !showOriginalAbstract && <AiLabel what="translation" className="mr-auto" />}
                  {translatedAbstract && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-6 text-[0.65rem] text-muted-foreground"
                      onClick={() => setShowOriginalAbstract((v) => !v)}
                    >
                      {showOriginalAbstract ? "View translated" : "View original (English)"}
                    </Button>
                  )}
                </div>
                <p className="dropcap mt-2 text-base leading-relaxed text-foreground/90">
                  {displayAbstract}
                </p>
                {/* OpenURL/COinS marker — Zotero/Mendeley browser connectors
                    auto-detect this article's metadata via this tag. */}
                <span {...coins} />

                {keywords.length > 0 && (
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <p className="eyebrow mr-1">Keywords</p>
                    {keywords.map((k) => (
                      <Badge key={k} variant="secondary" className="gap-1">
                        <Tag className="h-3 w-3" /> {k}
                      </Badge>
                    ))}
                  </div>
                )}

                {article.laySummary && (
                  <div className="mt-4 rounded-md border border-primary/20 bg-primary/5 p-4 not-prose">
                    <p className="eyebrow mb-1">Plain-language summary</p>
                    <p className="text-sm leading-relaxed text-foreground/85">{article.laySummary}</p>
                  </div>
                )}

                <FigureZoom src={zoomFig?.src ?? null} label={zoomFig?.label ?? ""} manifestUrl={`/api/iiif/article/${article.id}/manifest`} onClose={() => setZoomFig(null)} />
                <h2 className="mt-8 font-display text-xl font-semibold">Article body</h2>
                {bodyHtml && /<img\b/i.test(bodyHtml) && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    Select any figure to zoom in. All figures are also available as an{" "}
                    <a href={`/api/iiif/article/${article.id}/manifest`} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">IIIF manifest</a> for image viewers and archives.
                  </p>
                )}
                {bodyHtml ? (
                  <div
                    id="article-body"
                    ref={enhanceFigures}
                    onClick={(e) => openFigure(e.target)}
                    onKeyDown={(e) => {
                      if ((e.key === "Enter" || e.key === " ") && e.target instanceof HTMLImageElement) {
                        e.preventDefault();
                        openFigure(e.target);
                      }
                    }}
                    className="mt-2 text-sm leading-relaxed text-foreground/80 [&_h1]:mt-6 [&_h1]:font-display [&_h1]:text-lg [&_h1]:font-semibold [&_h2]:mt-6 [&_h2]:font-display [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:mt-4 [&_h3]:font-semibold [&_p]:mt-2 [&_table]:mt-4 [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:border-border [&_td]:p-1.5 [&_th]:border [&_th]:border-border [&_th]:bg-muted/50 [&_th]:p-1.5"
                    dangerouslySetInnerHTML={{ __html: bodyHtml }}
                  />
                ) : (
                  <p className="mt-2 text-sm leading-relaxed text-foreground/70 italic">
                    The full text isn’t available for inline preview for this
                    article (its manuscript format doesn’t support in-browser
                    rendering, or the galley hasn’t been generated yet) — use
                    the “Download PDF” button to read the complete article.
                  </p>
                )}

                {locale !== "en" && (
                  <GalleyTranslationPanel
                    articleId={article.id}
                    locale={locale}
                    canTranslate={canIssueCorrection}
                  />
                )}

                {references.length > 0 && (
                  <>
                    <h3 className="mt-6 font-display text-lg font-semibold">References</h3>
                    <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-xs text-foreground/70">
                      {references.map((ref) => (
                        <li key={ref.id}>
                          {ref.doi ? (
                            <a
                              href={`https://doi.org/${ref.doi}`}
                              target="_blank"
                              rel="noreferrer"
                              className="hover:text-primary hover:underline"
                            >
                              {ref.rawText}
                            </a>
                          ) : (
                            ref.rawText
                          )}
                          {ref.status === "NOT_FOUND" && (
                            <Badge variant="outline" className="ml-1.5 align-middle text-[0.55rem] border-amber-300 bg-amber-50 text-amber-700">
                              unverified
                            </Badge>
                          )}
                          {ref.classification && (
                            <Badge
                              variant="outline"
                              className={`ml-1.5 align-middle text-[0.55rem] ${
                                ref.classification === "SUPPORTING"
                                  ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                                  : ref.classification === "CONTRASTING"
                                  ? "border-rose-300 bg-rose-50 text-rose-700"
                                  : "border-border bg-muted/40 text-muted-foreground"
                              }`}
                            >
                              {ref.classification === "SUPPORTING"
                                ? "supporting"
                                : ref.classification === "CONTRASTING"
                                ? "contrasting"
                                : "mentioning"}
                            </Badge>
                          )}
                        </li>
                      ))}
                    </ol>
                  </>
                )}

                {article.status === "PUBLISHED" && <ArticleDiscussion articleId={article.id} />}

                {/* Publication Governance Standard's mandatory quality-
                    assurance disclaimer — every published Expert Insight
                    carries it, distinct from ordinary peer-review credit. */}
                {article.contentType === "EXPERT_INSIGHT" && article.status === "PUBLISHED" && (
                  <div className="not-prose mt-6 rounded-md border border-border bg-muted/30 p-3">
                    <p className="flex items-center gap-1.5 text-[0.7rem] text-muted-foreground">
                      <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                      This article was board-reviewed by the Council of Experts for industry relevance and professional alignment.
                    </p>
                  </div>
                )}
              </div>

              {/* Funding — captured at submission (grant support details), not
                  previously surfaced on the public article page. */}
              {funders.length > 0 && (
                <div className="mt-6 border-t border-border pt-5">
                  <p className="eyebrow mb-2">Funding</p>
                  <ul className="space-y-1 text-sm text-foreground/85">
                    {funders.map((f, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <Landmark className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                        <span>
                          {f.name}
                          {f.awardNumber ? ` · Award ${f.awardNumber}` : ""}
                          {f.id ? ` (${f.id})` : ""}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Disclosures — ICMJE/COPE-standard data-availability and
                  conflict-of-interest statements, captured at submission
                  alongside Funding above. Null/empty means the article
                  predates this field, not that nothing was disclosed. */}
              {(article.dataAvailabilityStatement || article.authorConflictOfInterest) && (
                <div className="mt-6 space-y-4 border-t border-border pt-5">
                  {article.dataAvailabilityStatement && (
                    <div>
                      <p className="eyebrow mb-1 flex items-center gap-1.5">
                        <Database className="h-3.5 w-3.5 text-primary" /> Data availability
                      </p>
                      <p className="text-sm text-foreground/85">{article.dataAvailabilityStatement}</p>
                    </div>
                  )}
                  {article.authorConflictOfInterest && (
                    <div>
                      <p className="eyebrow mb-1 flex items-center gap-1.5">
                        <Scale className="h-3.5 w-3.5 text-primary" /> Conflicts of interest
                      </p>
                      <p className="text-sm text-foreground/85">{article.authorConflictOfInterest}</p>
                    </div>
                  )}
                </div>
              )}
            </TabsContent>

            <TabsContent value="metrics" className="mt-6">
              <div className="space-y-5">
                <Card className="paper-card overflow-hidden">
                  <CardContent className="p-5">
                    <p className="eyebrow">Readership &amp; impact</p>
                    <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-[13rem_1fr] sm:items-center">
                      <div className="h-40 w-full sm:h-44">
                        <MetricsBarChart3D
                          items={[
                            { label: "Citations", value: citationMetrics?.available ? (citationMetrics.citedByCount ?? 0) : 0, color: "#9D5BC4" },
                            { label: "Page views", value: article.views, color: "#6B2D8E" },
                            { label: "PDF downloads", value: article.downloads, color: "#c9a55c" },
                          ]}
                        />
                      </div>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <div>
                          <div className="flex items-center gap-1.5 text-primary">
                            <Quote className="h-4 w-4" />
                            <p className="font-display text-2xl font-semibold text-foreground">
                              {citationMetrics ? (citationMetrics.available ? citationMetrics.citedByCount : "—") : "…"}
                            </p>
                          </div>
                          <p className="text-xs font-medium text-foreground/80">Citations (OpenAlex, live)</p>
                          <p className="mt-1 text-[0.7rem] leading-snug text-muted-foreground">{citationInterpretation(citationMetrics)}</p>
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5 text-primary">
                            <Eye className="h-4 w-4" />
                            <p className="font-display text-2xl font-semibold text-foreground">{article.views}</p>
                          </div>
                          <p className="text-xs font-medium text-foreground/80">Page views (all time)</p>
                          <p className="mt-1 text-[0.7rem] leading-snug text-muted-foreground">Cumulative reader traffic to this article&apos;s page.</p>
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5 text-primary">
                            <Download className="h-4 w-4" />
                            <p className="font-display text-2xl font-semibold text-foreground">{article.downloads}</p>
                          </div>
                          <p className="text-xs font-medium text-foreground/80">PDF downloads</p>
                          <p className="mt-1 text-[0.7rem] leading-snug text-muted-foreground">{downloadRateText(article.downloads, article.views)}</p>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="paper-card overflow-hidden">
                  <CardContent className="p-5">
                    <p className="eyebrow">Integrity &amp; originality</p>
                    <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-[13rem_1fr] sm:items-center">
                      <div className="h-40 w-full sm:h-44">
                        <MetricsFillGauge3D
                          items={[
                            { label: "In-corpus", value: article.plagiarismScore ?? 0, color: article.plagiarismScore != null ? similarityRiskBand(article.plagiarismScore).color : "#3D1A5C" },
                            { label: "iThenticate", value: article.ithenticateScore ?? null, color: "#9D5BC4" },
                          ]}
                        />
                      </div>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <div className="flex items-center gap-1.5 text-primary">
                            <ShieldCheck className="h-4 w-4" />
                            <p className="font-display text-2xl font-semibold text-foreground">{article.plagiarismScore ?? "—"}%</p>
                          </div>
                          <p className="text-xs font-medium text-foreground/80">In-corpus similarity (in-house)</p>
                          <p className="mt-1 text-[0.7rem] leading-snug text-muted-foreground">
                            {article.plagiarismScore != null
                              ? `${similarityRiskBand(article.plagiarismScore).label.charAt(0).toUpperCase() + similarityRiskBand(article.plagiarismScore).label.slice(1)} against this journal's own back-catalog, via the same cosine-similarity check editors use pre-publication.`
                              : "Not yet computed for this article."}
                          </p>
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5 text-primary">
                            <ShieldCheck className="h-4 w-4" />
                            <p className="font-display text-2xl font-semibold text-foreground">
                              {article.ithenticateScore != null ? `${article.ithenticateScore}%` : "Not checked"}
                            </p>
                          </div>
                          <p className="text-xs font-medium text-foreground/80">iThenticate similarity (enterprise, additional)</p>
                          <p className="mt-1 text-[0.7rem] leading-snug text-muted-foreground">
                            {article.ithenticateScore != null
                              ? "Overall match against Turnitin's full cross-publisher index, reviewed by editorial staff via the vendor's Similarity Report."
                              : "A paid additional check beyond the in-house score above — not run on every article."}
                          </p>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {attentionMetricsConfigured(article) && (
                <div className="mt-5 rounded-md border border-border bg-muted/30 p-4">
                  <p className="text-sm font-semibold text-foreground">Attention &amp; impact</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Live third-party attention tracking keyed to this article&apos;s DOI — social media, news,
                    policy documents, and blog mentions. A low or zero count reflects genuine, real-time tracking
                    data, not a placeholder.
                  </p>
                  <div className="mt-4 flex flex-wrap items-center gap-6">
                    <AltmetricBadge doi={article.doi!} />
                    <PlumXBadge doi={article.doi!} />
                  </div>
                </div>
              )}

              {/* DORA is Eleventh Press's own commitment, so white-label journals never show it. */}
              {!isWhitelabel(articleBranding) && (
                <a
                  href="/policies/peer-review#responsible-research-assessment-dora"
                  data-testid="article-dora-badge"
                  className="mt-5 flex items-center gap-3 rounded-md border border-border bg-muted/30 p-4 text-xs text-muted-foreground hover:border-primary/40"
                >
                  <DoraSignatoryBadge className="h-14 w-14" />
                  <span>
                    <span className="block text-sm font-semibold text-foreground">Research assessment</span>
                    Eleventh Press has signed DORA. This article is judged on its own merits, not on the journal it appears in. Read our statement.
                  </span>
                </a>
              )}
              {!isWhitelabel(articleBranding) && (
                <a
                  href="/policies/open-access#open-access-initiatives-and-resources"
                  data-testid="article-boai-badge"
                  className="mt-3 flex items-center gap-3 rounded-md border border-border bg-muted/30 p-4 text-xs text-muted-foreground hover:border-primary/40"
                >
                  <BoaiSignatoryLogo className="h-12" />
                  <span>
                    <span className="block text-sm font-semibold text-foreground">Open access</span>
                    Eleventh Press is an official international signatory of the Budapest Open Access Initiative. Free to read, no embargo. See how we follow it.
                  </span>
                </a>
              )}

              <div className="mt-5 rounded-md border border-border bg-muted/30 p-4 text-xs text-muted-foreground">
                <p className="font-semibold text-foreground">Indexing status</p>
                <ul className="mt-2 space-y-1">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    {DOI_REGISTRAR} DOI registered and metadata deposited
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    OAI-PMH 2.0 feed updated (Dublin Core)
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    Google Scholar citation_* meta tags present on page
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    JSON-LD ScholarlyArticle structured data embedded
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    Wikidata QuickStatements batch available (Cite tab)
                  </li>
                </ul>
              </div>
            </TabsContent>

            <TabsContent value="supplemental" className="mt-6">
              <SupplementalMaterialsTab article={article} />
            </TabsContent>

            <TabsContent value="cite" className="mt-6">
              <Card className="paper-card">
                <CardContent className="p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="eyebrow">Cite this article</p>
                    <Select value={citationFormat} onValueChange={(v) => setCitationFormat(v as CitationStyleId | "bibtex" | "ris" | "wikidata")}>
                      <SelectTrigger className="h-8 w-full text-xs sm:w-[15rem]" size="sm">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          <SelectLabel>Citation styles</SelectLabel>
                          {CITATION_STYLES.map((s) => (
                            <SelectItem key={s.id} value={s.id}>{s.label}</SelectItem>
                          ))}
                        </SelectGroup>
                        <SelectSeparator />
                        <SelectGroup>
                          <SelectLabel>Export formats</SelectLabel>
                          <SelectItem value="bibtex">BibTeX</SelectItem>
                          <SelectItem value="ris">RIS</SelectItem>
                          <SelectItem value="wikidata">Wikidata (QuickStatements)</SelectItem>
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  </div>
                  <pre className="mt-4 max-h-72 overflow-y-auto overflow-x-hidden whitespace-pre-wrap break-words rounded-md border border-border bg-muted/30 p-4 font-mono text-xs leading-relaxed epip-scroll">
{citationPreview}
                  </pre>
                  <div className="mt-3 flex flex-wrap justify-end gap-2">
                    <Button size="sm" variant="outline" asChild>
                      <a href={`/api/articles/${article.id}/export?format=ris`} download>
                        <Download className="mr-1.5 h-3.5 w-3.5" /> Download .ris
                      </a>
                    </Button>
                    <Button size="sm" variant="outline" asChild>
                      <a href={`/api/articles/${article.id}/export?format=bibtex`} download>
                        <Download className="mr-1.5 h-3.5 w-3.5" /> Download .bib
                      </a>
                    </Button>
                    <Button size="sm" variant="outline" asChild>
                      <a href={`/api/articles/${article.id}/export?format=wikidata`} download>
                        <Download className="mr-1.5 h-3.5 w-3.5" /> Download Wikidata batch
                      </a>
                    </Button>
                    <Button size="sm" variant="outline" asChild>
                      <a href={`/api/articles/${article.id}/export?format=marc`} download>
                        <Download className="mr-1.5 h-3.5 w-3.5" /> Download MARC (library catalog)
                      </a>
                    </Button>
                    {citationFormat === "wikidata" && (
                      <Button size="sm" variant="outline" asChild>
                        <a href="https://quickstatements.toolforge.org/" target="_blank" rel="noopener noreferrer">
                          Open QuickStatements
                        </a>
                      </Button>
                    )}
                    <Button size="sm" onClick={copyCitation}>
                      <FileText className="mr-1.5 h-3.5 w-3.5" /> Copy citation
                    </Button>
                  </div>
                  <p className="mt-2 text-right text-[0.65rem] text-muted-foreground">
                    Zotero and Mendeley&apos;s browser connectors also auto-detect this page&apos;s citation
                    data directly — no click needed.
                  </p>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="chat" className="mt-6">
              <ArticleChatPanel articleId={article.id} articleTitle={article.title} />
            </TabsContent>

            {/* Open peer review tab */}
            {openReviewStatus?.openReview && (
              <TabsContent value="reviews" className="mt-6">
                <OpenPeerReviewPanel reviews={publicReviews} published={openReviewStatus.published} />
              </TabsContent>
            )}

            {/* Transparent, anonymized Review History tab */}
            {reviewHistory?.enabled && (
              <TabsContent value="review-history" className="mt-6">
                <ReviewHistoryPanel data={reviewHistory} />
              </TabsContent>
            )}
          </Tabs>
        </div>

        {/* Sidebar */}
        <aside className="@container space-y-4">
          <ReaderToolsCard articleId={article.id} />
          <HighlightCapture articleId={article.id} targetId="article-body" />
          {/* PDF galley */}
          <Card className="paper-card">
            <CardContent className="p-5">
              <p className="eyebrow">Galleys</p>
              {/* Labels wrap inside their button instead of spilling past it in a narrow sidebar. */}
              <div className="mt-3 space-y-2 [&>[data-slot=button]]:h-auto [&>[data-slot=button]]:min-h-9 [&>[data-slot=button]]:whitespace-normal [&>[data-slot=button]]:py-2 [&>[data-slot=button]]:text-left [&>[data-slot=button]]:leading-snug">
                <Button
                  className="w-full justify-start"
                  variant="default"
                  onClick={async () => {
                    try {
                      const r = await apiFetch<{ url: string }>(`/api/articles/${article.id}/galley?format=pdf`);
                      window.open(r.url, "_blank");
                      // The galley route just incremented Article.downloads
                      // server-side — reflect it immediately in the Metrics
                      // tab instead of waiting for a full page reload.
                      setArticle((prev) => (prev ? { ...prev, downloads: prev.downloads + 1 } : prev));
                    } catch (e: any) {
                      toast.error("Galley not available", { description: e.message });
                    }
                  }}
                >
                  <IconChip icon={FileText} tone="inverted" /> Download PDF
                </Button>
                <Button
                  className="w-full justify-start"
                  variant="outline"
                  onClick={async () => {
                    if (pdfPreviewUrl) {
                      setPdfPreviewUrl(null);
                      return;
                    }
                    try {
                      // Reading online shows the published file directly: faster, and not counted as a download.
                      const r = await apiFetch<{ url: string }>(`/api/articles/${article.id}/galley?format=pdf&preview=1`);
                      setPdfPreviewUrl(r.url);
                    } catch (e: any) {
                      toast.error("Galley not available", { description: e.message });
                    }
                  }}
                >
                  <IconChip icon={BookText} /> {pdfPreviewUrl ? "Hide preview" : "Read online"}
                </Button>
                {pdfPreviewUrl && (
                  <PdfPreview src={pdfPreviewUrl} className="h-[70dvh] max-h-[640px]" />
                )}
                <Button className="w-full justify-start" variant="outline" asChild>
                  <a href={`/api/articles/${article.id}/study-guide`} download>
                    <IconChip icon={GraduationCap} /> Research Study Guide
                  </a>
                </Button>
                <Button
                  className="w-full justify-start"
                  variant="outline"
                  onClick={() => window.open(`/print/article/${article.id}`, "_blank")}
                >
                  <IconChip icon={Printer} /> Print-ready preview
                </Button>
                {article.galleyEpubKey && (
                  <Button
                    className="w-full justify-start"
                    variant="outline"
                    onClick={async () => {
                      try {
                        const r = await apiFetch<{ url: string }>(`/api/articles/${article.id}/galley?format=epub`);
                        window.open(r.url, "_blank");
                      } catch (e: any) {
                        toast.error("Galley not available", { description: e.message });
                      }
                    }}
                  >
                    <IconChip icon={Download} /> Download EPUB
                  </Button>
                )}
                {article.galleyJatsKey && (
                  <Button
                    className="w-full justify-start"
                    variant="outline"
                    onClick={async () => {
                      try {
                        const r = await apiFetch<{ url: string }>(`/api/articles/${article.id}/galley?format=jats`);
                        window.open(r.url, "_blank");
                      } catch (e: any) {
                        toast.error("Galley not available", { description: e.message });
                      }
                    }}
                  >
                    <IconChip icon={FileCode} /> Download JATS XML
                  </Button>
                )}
                <ResearchVisualButton articleId={article.id} kind="infographic" label="Research infographic (PDF)" icon={LayoutDashboard} />
                <ResearchVisualButton articleId={article.id} kind="poster" label="Research poster, A0 (PDF)" icon={Presentation} />
                {article.doi && (
                  <Button
                    className="w-full justify-start"
                    variant="outline"
                    asChild
                  >
                    <a href={`https://doi.org/${article.doi}`} target="_blank" rel="noreferrer">
                      <IconChip icon={ExternalLink} /> View DOI record
                    </a>
                  </Button>
                )}
                {article.contentHash && (
                  <Button
                    className="w-full justify-start"
                    variant="outline"
                    asChild
                  >
                    <a href={`/verify/article/${article.id}`} target="_blank" rel="noreferrer">
                      <IconChip icon={ShieldCheck} /> Verify digital provenance
                    </a>
                  </Button>
                )}
              </div>
              <Separator className="my-4" />
              <div className="space-y-1.5 text-xs">
                <p className="flex items-center justify-between gap-3">
                  <span className="text-muted-foreground">Licence</span>
                  <CcLicenceBadge code={JOURNAL_IDENTITY.license} />
                </p>
                {realDoi(article.doi, article.doiStatus) && (
                  <div className="mt-2 rounded-md border border-border bg-muted/30 p-2.5 text-[0.7rem] leading-snug" data-testid="article-permanent-link">
                    <span className="block text-xs font-semibold text-foreground">Cited as · permanent link</span>
                    <a href={`https://doi.org/${realDoi(article.doi, article.doiStatus)}`} target="_blank" rel="noreferrer" className="break-all font-mono text-muted-foreground hover:text-primary">
                      https://doi.org/{realDoi(article.doi, article.doiStatus)}
                    </a>
                  </div>
                )}
                {!isWhitelabel(articleBranding) && (
                  <p className="mt-2 flex items-center gap-3 text-[0.7rem] text-muted-foreground" data-testid="article-feeds">
                    <span>Feeds</span>
                    <a href="/api/feed/articles.xml" className="inline-flex items-center gap-1 hover:text-primary" aria-label="RSS feed of new articles"><Rss className="h-3.5 w-3.5" /> RSS</a>
                    <a href="/api/oai-pmh?verb=Identify" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-primary" aria-label="OAI-PMH metadata feed"><Globe className="h-3.5 w-3.5" /> OAI-PMH</a>
                  </p>
                )}
                {!isWhitelabel(articleBranding) && (
                  <a
                    href="/policies/peer-review#responsible-research-assessment-dora"
                    data-testid="article-dora-sidebar"
                    className="mt-2 flex items-center gap-3 rounded-md border border-border bg-muted/30 p-2.5 text-[0.7rem] leading-snug text-muted-foreground hover:border-primary/40"
                  >
                    <DoraSignatoryBadge className="h-14 w-14" />
                    <span>
                      <span className="block text-xs font-semibold text-foreground">Signatory of DORA</span>
                      Judged on its own merits, not the journal.
                    </span>
                  </a>
                )}
                {!isWhitelabel(articleBranding) && (
                  <a
                    href="/policies/open-access#open-access-initiatives-and-resources"
                    data-testid="article-boai-sidebar"
                    className="mt-2 flex items-center gap-3 rounded-md border border-border bg-muted/30 p-2.5 text-[0.7rem] leading-snug text-muted-foreground hover:border-primary/40"
                  >
                    <BoaiSignatoryLogo className="h-10" />
                    <span>
                      <span className="block text-xs font-semibold text-foreground">Signatory of BOAI</span>
                      Open access, no embargo.
                    </span>
                  </a>
                )}
                <p className="flex items-center justify-between gap-3">
                  <span className="text-muted-foreground">DOI status</span>
                  <Badge variant="outline" className="font-mono text-[0.6rem]">
                    {(article.doiStatus || "—").replace(/_/g, " ")}
                  </Badge>
                </p>
                <p className="flex items-center justify-between gap-3">
                  <span className="text-muted-foreground">Review model</span>
                  <span className="text-right capitalize">{(article.reviewModel || "").replace(/_/g, " ").toLowerCase()}</span>
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Listen */}
          <ArticleNarrationCard
            articleId={article.id}
            title={article.title}
            abstract={displayAbstract}
            bodyHtml={bodyHtml}
          />

          {/* Share */}
          <Card className="paper-card">
            <CardContent className="p-5">
              <p className="eyebrow">Share</p>
              <div className="mt-3 space-y-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full justify-start"
                  onClick={async () => {
                    // No DOI yet: share the article's own address instead of "doi.org/null".
                    const link = article.doi ? `https://doi.org/${article.doi}` : window.location.href;
                    try {
                      await navigator.clipboard.writeText(link);
                      toast.success(article.doi ? "DOI link copied" : "Article link copied");
                    } catch {
                      toast.error("Couldn't copy the link", { description: link });
                    }
                  }}
                >
                  <IconChip icon={Share2} size="sm" /> {article.doi ? "Copy DOI link" : "Copy article link"}
                </Button>
              </div>
              <Separator className="my-4" />
              <p className="text-xs font-medium text-foreground">Export to reference manager</p>
              {/* Labels wrap inside their button instead of spilling past it in a narrow sidebar. */}
              <div className="mt-2 space-y-2 [&>[data-slot=button]]:h-auto [&>[data-slot=button]]:min-h-8 [&>[data-slot=button]]:whitespace-normal [&>[data-slot=button]]:py-1.5 [&>[data-slot=button]]:text-left [&>[data-slot=button]]:leading-snug">
                <Button variant="outline" size="sm" className="w-full justify-start" asChild>
                  <a href={`/api/articles/${article.id}/export?format=ris`} download>
                    <IconChip icon={Download} size="sm" /> RIS (Zotero, EndNote)
                  </a>
                </Button>
                <Button variant="outline" size="sm" className="w-full justify-start" asChild>
                  <a href={`/api/articles/${article.id}/export?format=bibtex`} download>
                    <IconChip icon={Download} size="sm" /> BibTeX (Mendeley, LaTeX)
                  </a>
                </Button>
                <Button variant="outline" size="sm" className="w-full justify-start" asChild>
                  <a href={`/api/articles/${article.id}/export?format=wikidata`} download>
                    <IconChip icon={Download} size="sm" /> Wikidata (QuickStatements)
                  </a>
                </Button>
                <Button variant="outline" size="sm" className="w-full justify-start" asChild>
                  <a href={`/api/articles/${article.id}/export?format=marc`} download>
                    <IconChip icon={Download} size="sm" /> MARC (library catalog)
                  </a>
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Issue info */}
          {article.issueTitle && (
            <Card className="paper-card">
              <CardContent className="p-5">
                <p className="eyebrow">Issue</p>
                <p className="mt-2 font-display text-sm font-semibold">
                  {article.issueTitle}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {[article.publisher, article.journalIssn ? `ISSN ${article.journalIssn}` : null].filter(Boolean).join(" · ")}
                </p>
              </CardContent>
            </Card>
          )}
        </aside>
      </div>

      {/* Datasets (Zenodo / OSF / Dryad) */}
      <DatasetsSection articleId={article.id} />

      {/* Related */}
      {related.length > 0 && (
        <section className="mt-12 border-t border-border pt-8">
          <p className="eyebrow">Similar articles</p>
          <h2 className="mt-1 font-display text-2xl font-semibold">Continue reading</h2>
          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
            {related.map((r) => (
              <Card
                key={r.id}
                className="paper-card cursor-pointer transition-all hover:border-primary/30 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                role="button"
                tabIndex={0}
                aria-label={`Continue reading: ${r.title}`}
                onClick={() => openArticle(r.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    openArticle(r.id);
                  }
                }}
              >
                <CardContent className="p-4">
                  <Badge variant="outline" className={`border ${DISCIPLINE_COLORS[r.discipline]}`}>
                    {r.discipline}
                  </Badge>
                  <h3 className="mt-2 line-clamp-3 font-display text-sm font-semibold leading-snug">
                    {r.title}
                  </h3>
                  {r.whyRelated && (
                    <p className="mt-1.5 line-clamp-2 text-xs italic text-muted-foreground/90">{r.whyRelated}</p>
                  )}
                  <p className="mt-2 text-xs text-muted-foreground">
                    {r.citations} citations · {r.views} views
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      )}
    </article>
  );
}

type ExtractedTableData = DataTableChartTable;

interface StatcheckResultData {
  raw: string;
  test: "t" | "F" | "r" | "chi2";
  reportedP: number;
  reportedComparator: string;
  computedP: number;
  consistent: boolean;
  decisionError: boolean;
}

interface ReferenceIntegrityData {
  everSynced: boolean;
  syncedAt: string | null;
  flagged: {
    referenceId: string;
    rawText: string;
    doi: string;
    originalTitle: string | null;
    journal: string | null;
    retractionDate: string | null;
    reason: string | null;
  }[];
}

/**
 * Supplemental Materials tab — enhanced digital-scholarship reading aids
 * layered on top of what's already real about this article: the existing
 * AI lay summary (never regenerated here), an AI glossary auto-generated
 * at publish time (src/lib/glossary.ts — honestly empty when
 * unavailable, never a guessed definition), and any real numeric tables
 * the article's own body actually contains (src/lib/data-tables.ts —
 * never a fabricated chart).
 */
function ResearchVisualSection({
  articleId,
  kind,
  eyebrow,
  description,
  icon,
}: {
  articleId: string;
  kind: ResearchVisualKind;
  eyebrow: string;
  description: string;
  icon: LucideIcon;
}) {
  const [preview, setPreview] = useState(false);
  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <p className="eyebrow">{eyebrow}</p>
        <AiLabel what="visual" />
      </div>
      <div className="rounded-md border border-border p-4">
        <p className="text-sm text-muted-foreground">{description}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <ResearchVisualButton articleId={articleId} kind={kind} label="Download PDF" icon={icon} size="sm" className="justify-start" />
          <Button size="sm" variant="ghost" onClick={() => setPreview((p) => !p)}>
            <Eye className="mr-1.5 h-3.5 w-3.5" /> {preview ? "Hide preview" : "Preview"}
          </Button>
        </div>
        {preview && <PdfPreview src={researchVisualUrl(articleId, kind, true)} className="mt-4 h-[70dvh] max-h-[640px]" />}
      </div>
    </div>
  );
}

function SupplementalMaterialsTab({ article }: { article: ArticleDetail }) {
  const [tables, setTables] = useState<ExtractedTableData[] | null>(null);
  const [statcheckResults, setStatcheckResults] = useState<StatcheckResultData[] | null>(null);
  const [refIntegrity, setRefIntegrity] = useState<ReferenceIntegrityData | null>(null);

  useEffect(() => {
    let cancelled = false;
    apiFetch<{ tables: ExtractedTableData[] }>(`/api/articles/${article.id}/data-tables`)
      .then((res) => {
        if (!cancelled) setTables(res.tables);
      })
      .catch(() => {
        if (!cancelled) setTables([]);
      });
    apiFetch<{ results: StatcheckResultData[] }>(`/api/articles/${article.id}/statcheck`)
      .then((res) => {
        if (!cancelled) setStatcheckResults(res.results);
      })
      .catch(() => {
        if (!cancelled) setStatcheckResults([]);
      });
    apiFetch<ReferenceIntegrityData>(`/api/articles/${article.id}/reference-integrity`)
      .then((res) => {
        if (!cancelled) setRefIntegrity(res);
      })
      .catch(() => {
        if (!cancelled) setRefIntegrity({ everSynced: false, syncedAt: null, flagged: [] });
      });
    return () => {
      cancelled = true;
    };
  }, [article.id]);

  let glossaryTerms: { term: string; definition: string }[] = [];
  try {
    glossaryTerms = article.glossary ? JSON.parse(article.glossary) : [];
  } catch {
    glossaryTerms = [];
  }
  let glossaryMode: string | null = null;
  try {
    glossaryMode = article.glossaryMeta ? JSON.parse(article.glossaryMeta).mode : null;
  } catch {
    glossaryMode = null;
  }

  return (
    <div className="space-y-8">
      <ResearchVisualSection
        articleId={article.id}
        kind="graphical-abstract"
        eyebrow="Graphical abstract"
        description="A one-page visual summary of the study (context, approach, key findings and conclusion), ready for slides, social posts and journal submissions."
        icon={ImageIcon}
      />
      <ResearchVisualSection
        articleId={article.id}
        kind="framework"
        eyebrow="Theoretical framework / conceptual paradigm"
        description="The framework this study uses (its theories, variables or input-process-output paradigm), redrawn from the article, followed by the article's own framework figure exactly as published."
        icon={Network}
      />
      <div>
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <p className="eyebrow">Automated summary</p>
          {article.laySummary && <AiLabel what="summary" />}
        </div>
        {article.laySummary ? (
          <p className="rounded-md border border-primary/20 bg-primary/5 p-4 text-sm leading-relaxed text-foreground/85">
            {article.laySummary}
          </p>
        ) : (
          <p className="rounded-md border border-dashed border-border p-4 text-xs text-muted-foreground">
            No AI-generated summary is available for this article yet.
          </p>
        )}
      </div>

      <div>
        <p className="eyebrow mb-2">Inline definitions</p>
        {glossaryTerms.length > 0 ? (
          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {glossaryTerms.map((t, i) => (
              <div key={i} className="rounded-md border border-border p-3">
                <dt className="font-display text-sm font-semibold">{t.term}</dt>
                <dd className="mt-1 text-xs text-muted-foreground">{t.definition}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="rounded-md border border-dashed border-border p-4 text-xs text-muted-foreground">
            {glossaryMode === "unavailable"
              ? "AI glossary unavailable — no complex terminology definitions could be generated for this article yet."
              : "No AI glossary is available for this article yet."}
          </p>
        )}
      </div>

      <div>
        <p className="eyebrow mb-2">Interactive data visualization</p>
        {tables === null ? (
          <p className="text-xs text-muted-foreground">Loading…</p>
        ) : tables.length > 0 ? (
          <div className="space-y-6">
            {tables.map((t, i) => (
              <DataTableChart
                key={i}
                table={t}
                filenameBase={`${article.title.slice(0, 60)}-table-${i + 1}`}
                pdfHref={`/api/articles/${article.id}/data-tables/${i + 1}/pdf`}
              />
            ))}
          </div>
        ) : (
          <p className="rounded-md border border-dashed border-border p-4 text-xs text-muted-foreground">
            No structured data tables were found in this article.
          </p>
        )}
      </div>

      <div>
        <p className="eyebrow mb-2">Statistical consistency check</p>
        {statcheckResults === null ? (
          <p className="text-xs text-muted-foreground">Loading…</p>
        ) : statcheckResults.length === 0 ? (
          <p className="rounded-md border border-dashed border-border p-4 text-xs text-muted-foreground">
            No reported inferential statistics (t/F/r/chi-square tests) were detected to check.
          </p>
        ) : (
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground">
              {statcheckResults.filter((r) => r.consistent).length} of {statcheckResults.length} reported statistics
              recomputed consistently.
            </p>
            {statcheckResults
              .filter((r) => !r.consistent)
              .map((r, i) => (
                <div
                  key={i}
                  className={`rounded-md border p-3 text-xs ${r.decisionError ? "border-red-300 bg-red-50 text-red-900" : "border-amber-300 bg-amber-50 text-amber-900"}`}
                >
                  <p className="font-mono">{r.raw}</p>
                  <p className="mt-1">
                    Recomputed p {r.computedP < 0.001 ? "< .001" : `≈ ${r.computedP.toFixed(3)}`} —{" "}
                    {r.decisionError ? "significance conclusion would flip." : "reported p doesn't match recomputation."}
                  </p>
                </div>
              ))}
          </div>
        )}
      </div>

      <div>
        <p className="eyebrow mb-2">Cited-reference retraction check</p>
        {refIntegrity === null ? (
          <p className="text-xs text-muted-foreground">Loading…</p>
        ) : !refIntegrity.everSynced ? (
          <p className="rounded-md border border-dashed border-border p-4 text-xs text-muted-foreground">
            Retraction Watch Database cross-reference hasn&apos;t been run yet.
          </p>
        ) : refIntegrity.flagged.length === 0 ? (
          <p className="rounded-md border border-dashed border-border p-4 text-xs text-muted-foreground">
            Every resolved citation checked clean against the Retraction Watch Database
            {refIntegrity.syncedAt && ` (last synced ${new Date(refIntegrity.syncedAt).toLocaleDateString()})`}.
          </p>
        ) : (
          <div className="space-y-2">
            {refIntegrity.flagged.map((f) => (
              <div key={f.referenceId} className="rounded-md border border-red-300 bg-red-50 p-3 text-xs text-red-900">
                <p className="font-medium">Cites a retracted paper: {f.originalTitle || f.doi}</p>
                <p className="mt-1 text-red-800/80">{f.rawText}</p>
                {f.reason && <p className="mt-1">Reason: {f.reason.replace(/;/g, ", ").replace(/,\s*$/, "")}</p>}
                {f.retractionDate && <p>Retracted {new Date(f.retractionDate).toLocaleDateString()}</p>}
              </div>
            ))}
          </div>
        )}
      </div>

      <div>
        <p className="eyebrow mb-2">Post-publication discussion</p>
        {article.doi ? (
          <Button asChild variant="outline" size="sm">
            <a href={`https://pubpeer.com/search?q=${encodeURIComponent(article.doi)}`} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="mr-1.5 h-3.5 w-3.5" /> Check this paper on PubPeer
            </a>
          </Button>
        ) : (
          <p className="rounded-md border border-dashed border-border p-4 text-xs text-muted-foreground">
            No DOI is registered for this article yet.
          </p>
        )}
      </div>
    </div>
  );
}

const INTEGRITY_BANNER_COPY: Record<string, { label: string; tone: string }> = {
  CORRECTED: { label: "Correction issued", tone: "border-amber-300 bg-amber-50 text-amber-900" },
  UNDER_CONCERN: { label: "Expression of concern", tone: "border-amber-400 bg-amber-100 text-amber-950" },
  RETRACTED: { label: "Retracted", tone: "border-red-400 bg-red-50 text-red-950" },
};

function IntegrityBanner({ status, corrections }: { status: string; corrections: any[] }) {
  const copy = INTEGRITY_BANNER_COPY[status];
  if (!copy) return null;
  const latest = corrections[0];
  return (
    <div className={`mb-6 flex items-start gap-3 rounded-md border p-4 ${copy.tone}`}>
      <AlertTriangle className="mt-0.5 h-5 w-5 flex-shrink-0" />
      <div>
        <p className="font-display text-sm font-semibold">{copy.label}</p>
        {latest ? (
          <>
            <p className="mt-1 text-xs">{latest.title}</p>
            <p className="mt-1 text-xs opacity-80">{latest.description}</p>
            {latest.doi && (
              <p className="mt-1 font-mono text-[0.65rem] opacity-80">
                Notice DOI: {latest.doi}
              </p>
            )}
          </>
        ) : (
          <p className="mt-1 text-xs opacity-80">
            This article's status has been updated by the editorial office.
          </p>
        )}
      </div>
    </div>
  );
}

function IssueCorrectionDialog({
  articleId,
  onIssued,
}: {
  articleId: string;
  onIssued: (integrityStatus: string, corrections: any[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [type, setType] = useState<CorrectionType>("CORRIGENDUM");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");

  async function submit() {
    if (!title || !description) return;
    setSubmitting(true);
    try {
      await apiFetch(`/api/articles/${articleId}/corrections`, {
        method: "POST",
        body: JSON.stringify({ type, title, description }),
      });
      const { corrections } = await apiFetch<{ corrections: any[] }>(`/api/articles/${articleId}/corrections`);
      const integrityStatus =
        type === "RETRACTION" ? "RETRACTED" : type === "EXPRESSION_OF_CONCERN" ? "UNDER_CONCERN" : "CORRECTED";
      onIssued(integrityStatus, corrections);
      toast.success(`${CORRECTION_TYPE_LABELS[type]} issued`, {
        description: "Crossmark update deposited and the article page now shows the notice.",
      });
      setOpen(false);
      setTitle("");
      setDescription("");
    } catch (e: any) {
      toast.error("Failed to issue correction", { description: e.message });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="text-amber-700">
          <AlertTriangle className="mr-1.5 h-3.5 w-3.5" /> Issue correction/retraction
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Issue a correction or retraction</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Type</Label>
            <Select value={type} onValueChange={(v) => setType(v as CorrectionType)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(CORRECTION_TYPE_LABELS) as CorrectionType[]).map((k) => (
                  <SelectItem key={k} value={k}>{CORRECTION_TYPE_LABELS[k]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Notice title</Label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Short summary of the notice" />
          </div>
          <div className="space-y-1.5">
            <Label>Description</Label>
            <Textarea
              rows={5}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Explain what was wrong and, if applicable, how it was corrected. This will be shown publicly on the article page."
            />
          </div>
          <p className="text-xs text-muted-foreground">
            This records the notice against the article immediately. Crossref/Crossmark deposit
            of the notice only happens once a Crossref membership is configured — see the admin
            Crossref log for deposit status. This cannot be undone from the UI.
          </p>
          <Button onClick={submit} disabled={submitting || !title || !description} className="w-full">
            {submitting ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : null}
            Issue {CORRECTION_TYPE_LABELS[type].toLowerCase()}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function MetaTile({ icon: Icon, label, value }: { icon: any; label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-md border border-border bg-card p-3">
      <Icon className="h-3.5 w-3.5 shrink-0 text-primary" />
      <p className="mt-1 break-words font-sans text-sm leading-snug font-semibold">{value}</p>
      <p className="break-words text-[0.65rem] leading-snug text-muted-foreground">{label}</p>
    </div>
  );
}

/**
 * HeadMetas — a defense-in-depth duplicate of the tags src/app/article/[id]/
 * page.tsx's generateMetadata() already renders server-side for the real,
 * crawlable article URL. That server route is the authoritative surface
 * now (this client-side DOM injection is invisible to any crawler that
 * doesn't execute JavaScript, which is exactly the gap the server route
 * fixes) — this only still matters for the case where a visitor navigates
 * to this view client-side, inside the SPA, without a fresh page load.
 */
function HeadMetas({ article, authors }: { article: ArticleDetail; authors: any[] }) {
  const branding = useTenantBranding();
  const siteJournal = isWhitelabel(branding) ? branding.siteName || branding.tenantName || "" : "Eleventh Press International Journal";
  useEffect(() => {
    // On the real /article/... page load the server already rendered the
    // authoritative tags; adding a second set (with a different PDF URL)
    // would only give crawlers conflicting data.
    if (document.head.querySelector('meta[name="citation_title"]:not([data-client-meta])')) return;
    const tags: HTMLMetaElement[] = [];
    const push = (name: string, content: string) => {
      const t = document.createElement("meta");
      t.name = name;
      t.content = content;
      t.dataset.clientMeta = "";
      document.head.appendChild(t);
      tags.push(t);
    };
    push("citation_title", article.title);
    authors.forEach((a, i) => push(`citation_author`, a.name));
    const pubDate = scholarDate(article.publishedAt);
    if (pubDate) push("citation_publication_date", pubDate);
    push("citation_journal_title", article.journalName || siteJournal);
    if (article.journalIssn) push("citation_issn", article.journalIssn);
    if (article.volume) push("citation_volume", String(article.volume));
    if (article.issueNumber) push("citation_issue", String(article.issueNumber));
    if (article.doi) push("citation_doi", article.doi);
    // window.location.origin (not a hardcoded domain) so this is always
    // correct for whatever host is actually serving the page.
    push("citation_abstract_html_url", `${window.location.origin}${articlePath(article.id, article.title)}`);

    // The full-text PDF on this site, under the article's own path (the
    // same URL the server-rendered page publishes).
    if (article.galleyPdfKey) {
      push("citation_pdf_url", `${window.location.origin}${articlePdfPath(articlePath(article.id, article.title))}`);
    }

    return () => {
      tags.forEach((t) => t.remove());
    };
  }, [article, authors, siteJournal]);

  return null;
}

// ---------------------------------------------------------------------------
// ReviewHistoryPanel — the transparent, anonymized alternative to
// OpenPeerReviewPanel below: reviewer identities are never shown (only
// "Reviewer 1"/"Reviewer 2", numbered by src/app/api/articles/[id]/
// review-history/route.ts), alongside the author's own responses and any
// decision letters an editor has explicitly published, plus a real,
// citable Zenodo DOI for the compiled report when one has been minted.
// ---------------------------------------------------------------------------

function ReviewHistoryPanel({ data }: { data: ReviewHistoryData }) {
  if (!data.published) {
    return (
      <Card className="paper-card">
        <CardContent className="p-6">
          <div className="flex items-start gap-3">
            <Lock className="mt-1 h-5 w-5 flex-shrink-0 text-amber-600" />
            <div>
              <p className="font-display text-lg font-semibold">Review History pending publication</p>
              <p className="mt-1 text-sm text-muted-foreground">{data.message}</p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  const reviews = data.reviews || [];
  const authorResponses = data.authorResponses || [];
  const decisionLetters = data.decisionLetters || [];
  const communityReviews = data.communityReviews || [];

  return (
    <div className="space-y-8">
      {/* Sub-section 1: In-house Review — the journal's own editorial peer
          review process (anonymized reviewer rounds, author responses,
          published decision letters). */}
      <div className="space-y-4">
        <p className="eyebrow flex items-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5" />
          In-house Review
        </p>

        <Card className="paper-card bg-emerald-50/40">
          <CardContent className="p-5">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-1 h-5 w-5 flex-shrink-0 text-emerald-700" />
              <div>
                <p className="font-display text-base font-semibold">Transparent Review History</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Reviewer identities are withheld by design — reviews below are numbered, not named.
                  Author responses and published editorial decision letters are shown in full.
                </p>
                {data.reviewReportDoi && (
                  <p className="mt-2 text-xs">
                    Citable report:{" "}
                    <a
                      href={`https://doi.org/${data.reviewReportDoi}`}
                      target="_blank"
                      rel="noreferrer"
                      className="font-mono text-primary hover:underline"
                    >
                      https://doi.org/{data.reviewReportDoi}
                    </a>
                  </p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {reviews.length === 0 && authorResponses.length === 0 && decisionLetters.length === 0 ? (
          <Card className="paper-card">
            <CardContent className="p-6 text-center text-sm text-muted-foreground">
              Nothing has been published to the Review History yet.
            </CardContent>
          </Card>
        ) : (
          <>
            {reviews.map((r) => (
              <Card key={r.reviewerNumber} className="paper-card">
                <CardContent className="p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-display text-sm font-semibold">Reviewer {r.reviewerNumber}</p>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      {r.recommendation && (
                        <Badge variant="outline" className="text-[0.65rem]">{r.recommendation.replace(/_/g, " ")}</Badge>
                      )}
                      {r.overallScore != null && <span>Score: {r.overallScore}/5</span>}
                      {r.completedAt && <span>{new Date(r.completedAt).toLocaleDateString()}</span>}
                    </div>
                  </div>
                  {r.commentsToAuthor && (
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-foreground/85">{r.commentsToAuthor}</p>
                  )}
                </CardContent>
              </Card>
            ))}

            {authorResponses.map((a) => (
              <Card key={a.id} className="paper-card border-primary/20">
                <CardContent className="p-5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-display text-sm font-semibold">Author response — {a.authorName}</p>
                    <span className="text-xs text-muted-foreground">{new Date(a.createdAt).toLocaleDateString()}</span>
                  </div>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-foreground/85">{a.content}</p>
                </CardContent>
              </Card>
            ))}

            {decisionLetters.map((d) => (
              <Card key={d.id} className="paper-card border-amber-200 bg-amber-50/30">
                <CardContent className="p-5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-display text-sm font-semibold">
                      Editorial decision — {d.decision.replace(/_/g, " ")}
                    </p>
                    <span className="text-xs text-muted-foreground">
                      {d.editorName}{d.publishedAt ? ` · ${new Date(d.publishedAt).toLocaleDateString()}` : ""}
                    </span>
                  </div>
                  {d.letterBody && (
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-foreground/85">{d.letterBody}</p>
                  )}
                </CardContent>
              </Card>
            ))}
          </>
        )}
      </div>

      {/* Sub-section 2: Community and Independent Review — real, fetched
          reviews from Open Reputable Reviewer Platforms (Hypothes.is and
          PREreview, synced automatically; PCI, Sciety, SciPost, and
          OpenReview, editor-verified). Every entry links back to its
          source and is never authored or paraphrased by this platform. */}
      <div className="space-y-4">
        <p className="eyebrow flex items-center gap-1.5">
          <Users className="h-3.5 w-3.5" />
          Community and Independent Review
        </p>

        <CommunityReviewSection reviews={communityReviews} />
      </div>
    </div>
  );
}

function CommunityReviewSection({ reviews }: { reviews: CommunityReview[] }) {
  return (
    <div className="space-y-4">
      <Card className="paper-card bg-sky-50/40">
        <CardContent className="p-5">
          <div className="flex items-start gap-3">
            <Globe2 className="mt-1 h-5 w-5 flex-shrink-0 text-sky-700" />
            <div>
              <p className="font-display text-base font-semibold">Verified by Open Reputable Reviewer Platforms</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Real reviews and annotations sourced directly from Open Reputable Reviewer
                Platforms — established review communities recognized for their reviewer
                reputation, editorial integrity, and transparent, publicly auditable review
                databases. Independent of this journal&apos;s own editorial process and never
                authored or edited by this journal — each entry links back to its original
                source record for full traceability.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {reviews.length === 0 ? (
        <Card className="paper-card">
          <CardContent className="p-6 text-center text-sm text-muted-foreground">
            No independent reviews recorded yet. This section is checked automatically
            against Open Reputable Reviewer Platforms (Hypothes.is and PREreview), and is
            further strengthened by links our editorial team individually verifies and
            curates from other reputable reviewer communities (e.g. PCI, Sciety, SciPost,
            OpenReview) — so every entry meets the same standard of reviewer integrity.
          </CardContent>
        </Card>
      ) : (
        reviews.map((r) => (
          <Card key={r.id} className="paper-card">
            <CardContent className="p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="text-[0.65rem]">{r.channelLabel}</Badge>
                  {r.recommendation && (
                    <Badge variant="outline" className="text-[0.65rem]">{r.recommendation.replace(/_/g, " ")}</Badge>
                  )}
                  <p className="font-display text-sm font-semibold">{r.reviewerName || "Anonymous"}</p>
                </div>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  {r.postedAt && <span>{new Date(r.postedAt).toLocaleDateString()}</span>}
                  <a
                    href={r.externalUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1 text-primary hover:underline"
                  >
                    View source <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
              {r.channelDescription && (
                <p className="mt-1.5 text-[0.7rem] text-muted-foreground">{r.channelDescription}</p>
              )}
              {r.excerpt && (
                <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-foreground/85">{r.excerpt}</p>
              )}
            </CardContent>
          </Card>
        ))
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// OpenPeerReviewPanel — displays public reviewer identities, scores,
// recommendations, and comments-to-author for articles published under
// the open peer-review model.
// ---------------------------------------------------------------------------

function OpenPeerReviewPanel({ reviews, published }: { reviews: any[] | null; published: boolean }) {
  const branding = useTenantBranding();
  const orgName = isWhitelabel(branding) ? branding.siteName || branding.tenantName || "This journal" : "Eleventh Press International Publishing™";
  if (!published) {
    return (
      <Card className="paper-card">
        <CardContent className="p-6">
          <div className="flex items-start gap-3">
            <Lock className="mt-1 h-5 w-5 flex-shrink-0 text-amber-600" />
            <div>
              <p className="font-display text-lg font-semibold">Reviews pending publication</p>
              <p className="mt-1 text-sm text-muted-foreground">
                This article is published under the open peer-review model, but the article
                itself has not yet been published. Reviews will be released here
                automatically upon publication.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!reviews || reviews.length === 0) {
    return (
      <Card className="paper-card">
        <CardContent className="p-6">
          <div className="flex items-start gap-3">
            <MessageSquare className="mt-1 h-5 w-5 flex-shrink-0 text-muted-foreground" />
            <div>
              <p className="font-display text-lg font-semibold">No public reviews yet</p>
              <p className="mt-1 text-sm text-muted-foreground">
                This article was published under the open peer-review model, but no
                completed reviews have been marked public. The editorial office may
                still be processing the review file.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Banner */}
      <Card className="paper-card bg-emerald-50/40">
        <CardContent className="p-5">
          <div className="flex items-start gap-3">
            <Globe2 className="mt-1 h-5 w-5 flex-shrink-0 text-emerald-700" />
            <div>
              <p className="font-display text-base font-semibold text-emerald-900">
                Open peer review — full review history published
              </p>
              <p className="mt-1 text-xs text-emerald-800/80">
                {orgName} publishes the complete reviewer
                identities, recommendations, scores, and comments-to-author for articles
                that opt into open peer review. Confidential comments-to-editor remain
                private to the editorial office. This practice increases accountability,
                recognises reviewer labour, and provides readers with context for the
                editorial decision.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Summary stats */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <SummaryStat
          label="Reviews"
          value={String(reviews.length)}
          icon={MessageSquare}
        />
        <SummaryStat
          label="Accept"
          value={String(reviews.filter((r) => r.recommendation === "ACCEPT").length)}
          icon={ThumbsUp}
          color="text-emerald-600"
        />
        <SummaryStat
          label="Revisions"
          value={String(reviews.filter((r) => r.recommendation?.includes("REVISIONS")).length)}
          icon={AlertTriangle}
          color="text-amber-600"
        />
        <SummaryStat
          label="Reject"
          value={String(reviews.filter((r) => r.recommendation === "REJECT").length)}
          icon={ThumbsDown}
          color="text-rose-600"
        />
      </div>

      {/* Individual reviews */}
      {reviews.map((r, i) => (
        <Card key={r.id} className="paper-card">
          <CardContent className="p-5">
            {/* Reviewer header */}
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                  {r.reviewer?.fullName?.split(" ").map((p: string) => p[0]).slice(-2).join("") || "R"}
                </div>
                <div>
                  <p className="font-display text-base font-semibold">{r.reviewer?.fullName}</p>
                  <p className="text-xs text-muted-foreground">
                    {r.reviewer?.affiliation}
                    {r.reviewer?.country ? ` · ${r.reviewer.country}` : ""}
                  </p>
                  {r.reviewer?.orcid && (
                    <a
                      href={`https://orcid.org/${r.reviewer.orcid}`}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-0.5 inline-block font-mono text-[0.65rem] text-primary hover:underline"
                    >
                      ORCID {r.reviewer.orcid}
                    </a>
                  )}
                  {r.reviewer?.expertise && (
                    <p className="mt-0.5 text-[0.7rem] text-muted-foreground">
                      Expertise: {r.reviewer.expertise}
                    </p>
                  )}
                </div>
              </div>
              <div className="text-right">
                <Badge
                  variant="outline"
                  className={`text-[0.65rem] ${
                    r.recommendation === "ACCEPT"
                      ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                      : r.recommendation === "REJECT"
                      ? "border-rose-300 bg-rose-50 text-rose-700"
                      : "border-amber-300 bg-amber-50 text-amber-700"
                  }`}
                >
                  {r.recommendation?.replace(/_/g, " ") || "—"}
                </Badge>
                {r.completedAt && (
                  <p className="mt-1 text-[0.65rem] text-muted-foreground">
                    {new Date(r.completedAt).toLocaleDateString("en-GB", { year: "numeric", month: "short", day: "numeric" })}
                  </p>
                )}
              </div>
            </div>

            {/* Scores */}
            <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-md border border-border bg-muted/20 p-2">
                <p className="text-muted-foreground">Overall score</p>
                <p className="font-display text-lg font-semibold">{r.overallScore ?? "—"}/5</p>
              </div>
              <div className="rounded-md border border-border bg-muted/20 p-2">
                <p className="text-muted-foreground">Reviewer confidence</p>
                <p className="font-display text-lg font-semibold">{r.confidence ?? "—"}/5</p>
              </div>
            </div>

            {r.conflictOfInterest && (
              <p className="mt-3 rounded-md border border-amber-300 bg-amber-50 p-2 text-[0.7rem] text-amber-800">
                <AlertTriangle className="mr-1 inline h-3 w-3" />
                Reviewer declared a conflict of interest.
              </p>
            )}

            {/* Comments to author */}
            {r.commentsToAuthor && (
              <div className="mt-4">
                <p className="eyebrow mb-1">Comments to author</p>
                <div className="rounded-md border border-border bg-muted/20 p-3 text-sm leading-relaxed text-foreground/85">
                  {r.commentsToAuthor}
                </div>
              </div>
            )}

            <p className="mt-3 text-[0.65rem] text-muted-foreground">
              Review #{i + 1} · Confidential comments to editor are not published.
            </p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function SummaryStat({ label, value, icon: Icon, color = "text-primary" }: { label: string; value: string; icon: any; color?: string }) {
  return (
    <Card className="paper-card">
      <CardContent className="p-4">
        <Icon className={`h-4 w-4 ${color}`} />
        <p className="mt-1.5 font-display text-2xl font-semibold">{value}</p>
        <p className="text-xs text-muted-foreground">{label}</p>
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// DatasetsSection — displays linked datasets (Zenodo, OSF, Dryad, etc.)
// and shows a deposit dialog for authors/editors.
// ---------------------------------------------------------------------------
function DatasetsSection({ articleId }: { articleId: string }) {
  const [datasets, setDatasets] = useState<any[]>([]);
  const [reviewDoi, setReviewDoi] = useState<string | null>(null);
  const [canEdit, setCanEdit] = useState(false);
  const [showDeposit, setShowDeposit] = useState(false);
  const [showLink, setShowLink] = useState(false);
  const [linking, setLinking] = useState(false);
  const [linkForm, setLinkForm] = useState({ title: "", url: "", doi: "", relationType: "isSupplementedBy" });
  const [depositing, setDepositing] = useState(false);
  const [form, setForm] = useState({
    title: "",
    description: "",
    keywords: "",
    license: "CC-BY-4.0",
    accessRight: "open",
  });
  const { user } = useApp();
  const canDeposit = canEdit && !!user;

  async function refresh() {
    try {
      const r = await apiFetch<{ links: any[]; reviewReportDoi: string | null; canEdit: boolean }>(`/api/articles/${articleId}/data-links`);
      setDatasets(r.links);
      setReviewDoi(r.reviewReportDoi);
      setCanEdit(r.canEdit);
    } catch {
      // Unpublished and not yours: nothing to show.
    }
  }
  useEffect(() => {
    void Promise.resolve().then(refresh);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [articleId, user?.id]);

  async function addLink(e: React.FormEvent) {
    e.preventDefault();
    setLinking(true);
    try {
      await apiFetch(`/api/articles/${articleId}/data-links`, { method: "POST", body: JSON.stringify({ ...linkForm, doi: linkForm.doi || undefined }) });
      toast.success("Link added");
      setLinkForm({ title: "", url: "", doi: "", relationType: "isSupplementedBy" });
      setShowLink(false);
      await refresh();
    } catch (err: any) {
      toast.error(String(err.message || "Couldn't add the link").replace(/^\w+: /, ""));
    } finally {
      setLinking(false);
    }
  }

  async function removeLink(id: string) {
    if (!confirm("Remove this link from the article?")) return;
    try {
      await apiFetch(`/api/articles/${articleId}/data-links?linkId=${encodeURIComponent(id)}`, { method: "DELETE" });
      await refresh();
    } catch (err: any) {
      toast.error(err.message || "Couldn't remove the link");
    }
  }

  async function deposit() {
    setDepositing(true);
    try {
      const res = await apiFetch<any>("/api/datasets/zenodo", {
        method: "POST",
        body: JSON.stringify({
          articleId,
          ...form,
          keywords: form.keywords.split(",").map((k) => k.trim()).filter(Boolean),
        }),
      });
      if (res.ok) {
        toast.success("Dataset deposited", { description: res.message });
        setShowDeposit(false);
        setForm({ title: "", description: "", keywords: "", license: "CC-BY-4.0", accessRight: "open" });
        await refresh();
      } else {
        toast.error("Deposit failed", { description: res.message });
      }
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setDepositing(false);
    }
  }

  return (
    <section className="mt-12 border-t border-border pt-8">
      <div className="flex items-center justify-between">
        <div>
          <p className="eyebrow">Data, code and review</p>
          <h2 className="mt-1 font-display text-2xl font-semibold">Research data and code</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Datasets and code behind this article, wherever they are kept (Zenodo, OSF, Dryad, Figshare, Dataverse, GitHub, Software Heritage…), and its open peer-review report. The same links go into the DOI records and our public{" "}
            <a href={`/api/scholix?articleId=${articleId}`} className="text-primary hover:underline">Scholix feed</a>, so indexes can follow them.
          </p>
        </div>
        {canDeposit && (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => { setShowLink(!showLink); setShowDeposit(false); }}>
              <ExternalLink className="mr-1.5 h-3.5 w-3.5" /> Link data or code
            </Button>
            <Button variant="outline" size="sm" onClick={() => { setShowDeposit(!showDeposit); setShowLink(false); }}>
              <Database className="mr-1.5 h-3.5 w-3.5" /> Deposit dataset
            </Button>
          </div>
        )}
      </div>

      {showLink && (
        <Card className="paper-card mt-4">
          <CardContent className="p-5">
            <form onSubmit={addLink} className="space-y-3" data-testid="data-link-form">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="dl-title" className="text-xs">Title</Label>
                  <Input id="dl-title" required maxLength={300} value={linkForm.title} onChange={(e) => setLinkForm({ ...linkForm, title: e.target.value })} placeholder="Survey responses, 2024–2025" className="h-9" />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="dl-url" className="text-xs">Address (https://)</Label>
                  <Input id="dl-url" type="url" required value={linkForm.url} onChange={(e) => setLinkForm({ ...linkForm, url: e.target.value })} placeholder="https://doi.org/10.5281/zenodo.… or https://github.com/…" className="h-9" />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="dl-doi" className="text-xs">DOI (if it has one)</Label>
                  <Input id="dl-doi" value={linkForm.doi} onChange={(e) => setLinkForm({ ...linkForm, doi: e.target.value })} placeholder="10.5061/dryad.…" className="h-9" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">How it relates to this article</Label>
                  <Select value={linkForm.relationType} onValueChange={(v) => setLinkForm({ ...linkForm, relationType: v })}>
                    <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {Object.entries(RELATION_LABELS).map(([k, label]) => (
                        <SelectItem key={k} value={k}>{label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="ghost" size="sm" onClick={() => setShowLink(false)}>Cancel</Button>
                <Button type="submit" size="sm" disabled={linking}>{linking && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}Add link</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Deposit form */}
      {showDeposit && (
        <Card className="paper-card mt-4">
          <CardContent className="space-y-3 p-5">
            <div className="space-y-1">
              <Label className="text-xs">Dataset title</Label>
              <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Supporting data for…" className="h-9" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Description</Label>
              <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={3} placeholder="Describe the dataset contents, format, and collection method…" />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label className="text-xs">Keywords (comma-separated)</Label>
                <Input value={form.keywords} onChange={(e) => setForm({ ...form, keywords: e.target.value })} placeholder="climate, temperature" className="h-9" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">License</Label>
                <Select value={form.license} onValueChange={(v) => setForm({ ...form, license: v })}>
                  <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="CC-BY-4.0">CC-BY-4.0</SelectItem>
                    <SelectItem value="CC0-1.0">CC0 (Public Domain)</SelectItem>
                    <SelectItem value="CC-BY-NC-4.0">CC-BY-NC-4.0</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Access</Label>
                <Select value={form.accessRight} onValueChange={(v) => setForm({ ...form, accessRight: v })}>
                  <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="open">Open</SelectItem>
                    <SelectItem value="restricted">Restricted</SelectItem>
                    <SelectItem value="closed">Closed</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setShowDeposit(false)}>Cancel</Button>
              <Button size="sm" onClick={deposit} disabled={depositing || !form.title}>
                {depositing && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                Deposit to Zenodo
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Dataset list */}
      <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2">
        {datasets.length === 0 ? (
          <p className="col-span-2 py-6 text-center text-sm text-muted-foreground">
            No data or code linked yet. {canDeposit ? "Use “Link data or code”, or deposit a dataset on Zenodo." : ""}
          </p>
        ) : (
          datasets.map((d) => (
            <Card key={d.id} className="paper-card">
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="outline" className="text-[0.6rem]">{d.kind === "SOFTWARE" ? "Code" : "Data"} · {d.repository}</Badge>
                      <span className="text-[0.65rem] text-muted-foreground">{RELATION_LABELS[d.relationType as keyof typeof RELATION_LABELS] ?? ""}</span>
                      {d.datasetDoi && (
                        <code className="font-mono text-[0.6rem] text-muted-foreground">{d.datasetDoi}</code>
                      )}
                    </div>
                    <p className="mt-2 font-display text-sm font-semibold">{d.datasetTitle}</p>
                    <a href={d.datasetDoi ? `https://doi.org/${d.datasetDoi}` : d.datasetUrl} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 break-all text-xs text-primary hover:underline">
                      <ExternalLink className="h-3 w-3 shrink-0" /> {d.datasetDoi ? `https://doi.org/${d.datasetDoi}` : d.datasetUrl}
                    </a>
                  </div>
                  {canEdit && (
                    <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={() => removeLink(d.id)}>Remove</Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
      {reviewDoi && (
        <p className="mt-4 text-sm">
          <span className="font-medium">Open peer-review report:</span>{" "}
          <a href={`https://doi.org/${reviewDoi}`} target="_blank" rel="noreferrer" className="font-mono text-primary hover:underline">https://doi.org/{reviewDoi}</a>
        </p>
      )}
    </section>
  );
}
