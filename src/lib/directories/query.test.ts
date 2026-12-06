import { describe, expect, test } from "bun:test";
import { dirQueryString, isFiltered, parseDirQuery } from "./query";
import { COLLECTION_COVER_PHOTO } from "./covers";
import { COLLECTION_KEYS } from "./collections";

describe("directory search addresses", () => {
  test("reads a search and writes it back without defaults", () => {
    const q = parseDirQuery({ dir: "journals-publishers", q: "  ocean  ", country: "gb", source: "doaj", premium: "1", sort: "name", page: "2" });
    expect(q).toEqual({ dir: "journals-publishers", q: "ocean", category: null, country: "GB", source: "DOAJ", premium: true, layers: [], city: null, sort: "name", page: 2 });
    expect(dirQueryString(q)).toBe("?dir=journals-publishers&q=ocean&country=GB&source=DOAJ&premium=1&sort=name&page=2");
    expect(dirQueryString(q, false)).not.toContain("dir=");
    expect(isFiltered(q)).toBe(true);
  });

  test("ignores unknown or unsafe values", () => {
    const q = parseDirQuery({ dir: "nope", country: "<x>", source: "SCRAPED", sort: "random", page: "-4" });
    expect(q.dir).toBeNull();
    expect(q.country).toBeNull();
    expect(q.source).toBeNull();
    expect(q.sort).toBe("relevance");
    expect(q.page).toBe(1);
    expect(dirQueryString(q)).toBe("");
    expect(isFiltered(q)).toBe(false);
  });

  test("a directory's own page always keeps its directory", () => {
    expect(parseDirQuery({ dir: "investors" }, "datasets").dir).toBe("datasets");
  });

  test("every directory has its own cover photo", () => {
    for (const k of COLLECTION_KEYS) expect(COLLECTION_COVER_PHOTO[k]).toBeTruthy();
    const ids = Object.values(COLLECTION_COVER_PHOTO);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
