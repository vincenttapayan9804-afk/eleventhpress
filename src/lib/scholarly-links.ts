/**
 * Links between an article and the things around it: its datasets and code
 * (DatasetLink rows), and its open peer-review report (Article.reviewReportDoi).
 *
 * The same links are written in three places so every index can follow them:
 *  - Zenodo/DataCite metadata of the deposits (related_identifiers),
 *  - the public Scholix feed (GET /api/scholix?doi=…), the format used by
 *    Scholexplorer/OpenAIRE and the Data Citation community,
 *  - the article page ("Data, code and review").
 * Pure helpers; tested in scholarly-links.test.ts.
 */

export const LINK_KINDS = ["DATASET", "SOFTWARE"] as const;
export type LinkKind = (typeof LINK_KINDS)[number];

/** Repositories we label; anything else is "OTHER". GITHUB/GITLAB/SWH are software. */
export const REPOSITORIES = ["ZENODO", "OSF", "DRYAD", "FIGSHARE", "DATAVERSE", "GITHUB", "GITLAB", "SWH", "OTHER"] as const;
export type Repository = (typeof REPOSITORIES)[number];
const SOFTWARE_REPOS = new Set(["GITHUB", "GITLAB", "SWH"]);

/** DataCite relation types an author may choose (article → the linked item). */
export const RELATION_TYPES = ["isSupplementedBy", "references", "isDerivedFrom", "requires"] as const;
export type RelationType = (typeof RELATION_TYPES)[number];

export const RELATION_LABELS: Record<RelationType, string> = {
  isSupplementedBy: "Data or code behind this article",
  references: "Cited by this article",
  isDerivedFrom: "This article is derived from it",
  requires: "Needed to reproduce this article",
};

export function kindOf(repository: string): LinkKind {
  return SOFTWARE_REPOS.has(repository) ? "SOFTWARE" : "DATASET";
}

/** "https://doi.org/10.5281/zenodo.1", "doi:10.5281/zenodo.1", "10.5281/zenodo.1" → "10.5281/zenodo.1". */
export function normaliseDoi(input: string | null | undefined): string | null {
  const v = (input ?? "").trim().replace(/^https?:\/\/(dx\.)?doi\.org\//i, "").replace(/^doi:\s*/i, "");
  return /^10\.\d{4,9}\/\S+$/.test(v) ? v : null;
}

/** Guess the repository from a URL or DOI prefix, for the label. */
export function repositoryFor(url: string, doi: string | null): Repository {
  const d = doi ?? "";
  const h = (() => {
    try {
      return new URL(url).hostname.toLowerCase();
    } catch {
      return "";
    }
  })();
  if (d.startsWith("10.5281/") || h.endsWith("zenodo.org")) return "ZENODO";
  if (d.startsWith("10.17605/") || h.endsWith("osf.io")) return "OSF";
  if (d.startsWith("10.5061/") || h.endsWith("datadryad.org")) return "DRYAD";
  if (d.startsWith("10.6084/") || h.endsWith("figshare.com")) return "FIGSHARE";
  if (h.includes("dataverse")) return "DATAVERSE";
  if (h === "github.com") return "GITHUB";
  if (h === "gitlab.com") return "GITLAB";
  if (h.endsWith("softwareheritage.org")) return "SWH";
  return "OTHER";
}

/** Checks a link someone wants to add. Returns an error message or null. */
export function linkProblem(input: { url: string; doi?: string | null; title: string }): string | null {
  if (!input.title.trim() || input.title.length > 300) return "Give the dataset or code a title (up to 300 characters)";
  let u: URL;
  try {
    u = new URL(input.url);
  } catch {
    return "Enter the full address, starting with https://";
  }
  if (u.protocol !== "https:") return "The address must start with https://";
  if (input.doi && !normaliseDoi(input.doi)) return "That doesn't look like a DOI (it should start with 10.)";
  return null;
}

export interface LinkRow {
  datasetDoi: string | null;
  datasetUrl: string;
  datasetTitle: string;
  repository: string;
  relationType: string;
  createdAt?: Date;
}

/** Zenodo (DataCite) related_identifiers for an article deposit. */
export function zenodoRelatedForArticle(links: LinkRow[], reviewReportDoi: string | null): { identifier: string; relation: string; scheme?: string; resource_type?: string }[] {
  const out = links.map((l) => {
    const doi = normaliseDoi(l.datasetDoi);
    return {
      identifier: doi ?? l.datasetUrl,
      relation: (RELATION_TYPES as readonly string[]).includes(l.relationType) ? l.relationType : "isSupplementedBy",
      ...(doi ? { scheme: "doi" } : { scheme: "url" }),
      resource_type: kindOf(l.repository) === "SOFTWARE" ? "software" : "dataset",
    };
  });
  const review = normaliseDoi(reviewReportDoi);
  if (review) out.push({ identifier: review, relation: "isReviewedBy", scheme: "doi", resource_type: "publication-peerreview" });
  return out;
}

/** Zenodo related_identifiers for a peer-review report: it reviews the article. */
export function zenodoRelatedForReview(articleDoi: string | null, articleUrl: string): { identifier: string; relation: string; scheme: string; resource_type: string }[] {
  const doi = normaliseDoi(articleDoi);
  return [{ identifier: doi ?? articleUrl, relation: "reviews", scheme: doi ? "doi" : "url", resource_type: "publication-article" }];
}

// ---- Scholix v4 (https://scholix.org) ------------------------------------

interface ScholixObject {
  Identifier: { ID: string; IDScheme: "doi" | "url"; IDURL: string }[];
  Type: "literature" | "dataset" | "software" | "other";
  Title?: string;
  Publisher?: { Name: string }[];
}

function obj(doiOrUrl: string, type: ScholixObject["Type"], title?: string, publisher?: string): ScholixObject {
  const doi = normaliseDoi(doiOrUrl);
  return {
    Identifier: [doi ? { ID: doi, IDScheme: "doi", IDURL: `https://doi.org/${doi}` } : { ID: doiOrUrl, IDScheme: "url", IDURL: doiOrUrl }],
    Type: type,
    ...(title ? { Title: title } : {}),
    ...(publisher ? { Publisher: [{ Name: publisher }] } : {}),
  };
}

const SCHOLIX_TYPE: Record<string, { Name: "IsSupplementedBy" | "References" | "IsRelatedTo"; SubType?: string }> = {
  isSupplementedBy: { Name: "IsSupplementedBy" },
  references: { Name: "References" },
  isDerivedFrom: { Name: "IsRelatedTo", SubType: "IsDerivedFrom" },
  requires: { Name: "IsRelatedTo", SubType: "Requires" },
  isReviewedBy: { Name: "IsRelatedTo", SubType: "IsReviewedBy" },
};

/** Scholix link-information packages for one published article. */
export function scholixLinks(article: { doi: string | null; url: string; title: string; publishedAt: Date | null }, links: LinkRow[], reviewReportDoi: string | null, publisher: string) {
  const source = obj(article.doi ?? article.url, "literature", article.title, publisher);
  const date = (article.publishedAt ?? new Date()).toISOString();
  const pkg = (relation: string, target: ScholixObject, linkDate: Date | undefined) => {
    const t = SCHOLIX_TYPE[relation] ?? SCHOLIX_TYPE.isSupplementedBy;
    return {
      LinkPublicationDate: (linkDate ?? new Date(date)).toISOString(),
      LinkProvider: [{ Name: publisher }],
      RelationshipType: { Name: t.Name, ...(t.SubType ? { SubType: t.SubType, SubTypeSchema: "DataCite" } : {}) },
      Source: source,
      Target: target,
    };
  };
  const out = links.map((l) => pkg(l.relationType, obj(l.datasetDoi ?? l.datasetUrl, kindOf(l.repository) === "SOFTWARE" ? "software" : "dataset", l.datasetTitle), l.createdAt));
  const review = normaliseDoi(reviewReportDoi);
  if (review) out.push(pkg("isReviewedBy", obj(review, "literature", `Peer Review Report: "${article.title}"`, publisher), undefined));
  return out;
}
