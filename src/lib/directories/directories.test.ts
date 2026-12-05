import { describe, expect, test } from "bun:test";
import { DIRECTORY_COLLECTIONS, DIRECTORY_GROUPS, collectionByKey } from "./collections";
import { DIRECTORY_ENTRIES, countByCollection, entriesIn, filterEntries, findEntry, slugify } from "./entries";

describe("institutional directories", () => {
  test("sixteen directories in three groups, with the names as given", () => {
    expect(DIRECTORY_COLLECTIONS).toHaveLength(16);
    expect(DIRECTORY_GROUPS.map((g) => g.label)).toEqual([
      "Global institutional and organizational directories",
      "Research, knowledge and intellectual asset directories",
      "Business, innovation and technology directories",
    ]);
    for (const c of DIRECTORY_COLLECTIONS) expect(c.title.endsWith("Directory")).toBe(true);
    expect(new Set(DIRECTORY_COLLECTIONS.map((c) => c.key)).size).toBe(16);
  });

  test("every entry belongs to a real directory and one of its categories", () => {
    for (const e of DIRECTORY_ENTRIES) {
      const c = collectionByKey(e.collection);
      expect(c, e.name).toBeDefined();
      expect(c!.categories, `${e.name}: ${e.category}`).toContain(e.category);
      expect(e.url.startsWith("https://"), e.name).toBe(true);
      expect(e.country === "INTL" || e.country === "EU" || /^[A-Z]{2}$/.test(e.country), e.name).toBe(true);
      expect(e.summary.length).toBeGreaterThan(20);
      expect(e.verification).toBe("SOURCE_LISTED");
    }
  });

  test("slugs are unique within each directory, and every directory has at least ten entries", () => {
    const counts = countByCollection();
    for (const c of DIRECTORY_COLLECTIONS) {
      const list = entriesIn(c.key);
      expect(new Set(list.map((e) => e.slug)).size).toBe(list.length);
      expect(counts[c.key], c.key).toBeGreaterThanOrEqual(10);
    }
  });

  test("never claims verification, endorsement or the site's own name in data", () => {
    const text = JSON.stringify({ DIRECTORY_COLLECTIONS, DIRECTORY_ENTRIES });
    expect(text).not.toMatch(/Eleventh Press|officially verified|endorsed by us|partner of/i);
  });

  test("helpers", () => {
    expect(slugify("Médecins Sans Frontières")).toBe("medecins-sans-frontieres");
    expect(slugify("Bill & Melinda Gates Foundation")).toBe("bill-and-melinda-gates-foundation");
    expect(findEntry("repositories", "arxiv")?.name).toBe("arXiv");
    const repos = entriesIn("repositories");
    expect(filterEntries(repos, { category: "Preprint servers" }).every((e) => e.category === "Preprint servers")).toBe(true);
    expect(filterEntries(repos, { text: "cern" }).map((e) => e.name)).toContain("Zenodo");
  });
});

import { entrySuggestionSchema, reviewAreaFor, reviewNoteFor } from "./suggest";

describe("suggest an organisation", () => {
  test("accepts a good suggestion and rejects bad links and honeypots", () => {
    const ok = { name: "Example Institute", officialUrl: "https://example.org", directory: "think-tanks", summary: "An institute that studies public policy in the region." };
    expect(entrySuggestionSchema.safeParse(ok).success).toBe(true);
    expect(entrySuggestionSchema.safeParse({ ...ok, officialUrl: "http://example.org" }).success).toBe(false);
    expect(entrySuggestionSchema.safeParse({ ...ok, directory: "nope" }).success).toBe(false);
    expect(entrySuggestionSchema.safeParse({ ...ok, website: "spam" }).success).toBe(false);
  });
  test("files suggestions in the shared review queue with a clear note", () => {
    expect(reviewAreaFor("datasets")).toBe("open-knowledge");
    expect(reviewAreaFor("investors")).toBe("entrepreneurship");
    expect(reviewAreaFor("associations")).toBe("networks");
    expect(reviewNoteFor("datasets")).toContain("Do not publish it as an opportunity");
  });
});
