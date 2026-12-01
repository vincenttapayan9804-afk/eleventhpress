import { describe, expect, test } from "bun:test";
import { kindOf, linkProblem, normaliseDoi, repositoryFor, scholixLinks, zenodoRelatedForArticle, zenodoRelatedForReview } from "./scholarly-links";

describe("DOIs and repositories", () => {
  test("DOIs in any common form are normalised", () => {
    expect(normaliseDoi("https://doi.org/10.5281/zenodo.123")).toBe("10.5281/zenodo.123");
    expect(normaliseDoi("doi:10.5061/dryad.abc")).toBe("10.5061/dryad.abc");
    expect(normaliseDoi("10.6084/m9.figshare.1")).toBe("10.6084/m9.figshare.1");
    expect(normaliseDoi("https://github.com/x/y")).toBeNull();
    expect(normaliseDoi(null)).toBeNull();
  });
  test("repository and kind are recognised", () => {
    expect(repositoryFor("https://zenodo.org/records/1", null)).toBe("ZENODO");
    expect(repositoryFor("https://example.org", "10.5061/dryad.x")).toBe("DRYAD");
    expect(repositoryFor("https://github.com/a/b", null)).toBe("GITHUB");
    expect(repositoryFor("https://archive.softwareheritage.org/swh:1:dir:abc", null)).toBe("SWH");
    expect(repositoryFor("https://data.example.edu/x", null)).toBe("OTHER");
    expect(kindOf("GITHUB")).toBe("SOFTWARE");
    expect(kindOf("ZENODO")).toBe("DATASET");
  });
  test("links must be https with a title and a real DOI", () => {
    expect(linkProblem({ url: "https://github.com/a/b", title: "Code" })).toBeNull();
    expect(linkProblem({ url: "http://github.com/a/b", title: "Code" })).not.toBeNull();
    expect(linkProblem({ url: "https://x.org", title: " " })).not.toBeNull();
    expect(linkProblem({ url: "https://x.org", title: "T", doi: "not-a-doi" })).not.toBeNull();
  });
});

const links = [
  { datasetDoi: "10.5281/zenodo.9", datasetUrl: "https://zenodo.org/records/9", datasetTitle: "Data", repository: "ZENODO", relationType: "isSupplementedBy" },
  { datasetDoi: null, datasetUrl: "https://github.com/a/b", datasetTitle: "Code", repository: "GITHUB", relationType: "requires" },
];

describe("DOI record links (Zenodo / DataCite)", () => {
  test("article → data, code and its review report", () => {
    expect(zenodoRelatedForArticle(links, "10.5281/zenodo.77")).toEqual([
      { identifier: "10.5281/zenodo.9", relation: "isSupplementedBy", scheme: "doi", resource_type: "dataset" },
      { identifier: "https://github.com/a/b", relation: "requires", scheme: "url", resource_type: "software" },
      { identifier: "10.5281/zenodo.77", relation: "isReviewedBy", scheme: "doi", resource_type: "publication-peerreview" },
    ]);
  });
  test("review report → the article it reviews", () => {
    expect(zenodoRelatedForReview("10.5281/zenodo.5", "https://x/article/1")).toEqual([{ identifier: "10.5281/zenodo.5", relation: "reviews", scheme: "doi", resource_type: "publication-article" }]);
    expect(zenodoRelatedForReview(null, "https://x/article/1")[0]).toMatchObject({ identifier: "https://x/article/1", scheme: "url" });
  });
});

describe("Scholix feed", () => {
  test("one package per link, with Scholix relationship names", () => {
    const out = scholixLinks({ doi: "10.5281/zenodo.5", url: "https://x/article/1", title: "A study", publishedAt: new Date("2026-11-01T00:00:00Z") }, links, "10.5281/zenodo.77", "Eleventh Press");
    expect(out).toHaveLength(3);
    expect(out[0]).toMatchObject({ RelationshipType: { Name: "IsSupplementedBy" }, Source: { Type: "literature", Identifier: [{ IDScheme: "doi", ID: "10.5281/zenodo.5" }] }, Target: { Type: "dataset" } });
    expect(out[1]).toMatchObject({ RelationshipType: { Name: "IsRelatedTo", SubType: "Requires" }, Target: { Type: "software", Identifier: [{ IDScheme: "url" }] } });
    expect(out[2]).toMatchObject({ RelationshipType: { Name: "IsRelatedTo", SubType: "IsReviewedBy" }, Target: { Type: "literature" } });
    expect(out[0].LinkProvider).toEqual([{ Name: "Eleventh Press" }]);
  });
});
