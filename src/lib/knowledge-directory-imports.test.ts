import { describe, expect, test } from "bun:test";
import { euProgramme, importSlug, importSourceOf, mapEuTopic, mapGrantsGov, usDate } from "./knowledge-directory-imports";

const now = new Date("2026-12-05T12:00:00Z");

describe("EU Funding & Tenders mapping", () => {
  const topic = {
    url: "https://ec.europa.eu/info/funding-tenders/opportunities/portal/screen/opportunities/topic-details/CREA-MEDIA-2027-TVONLINE-3",
    metadata: {
      identifier: ["CREA-MEDIA-2027-TVONLINE-3"], title: ["TV and online content Fiction projects"], callTitle: ["TV and online content"],
      url: ["https://ec.europa.eu/info/funding-tenders/opportunities/portal/screen/opportunities/topic-details/CREA-MEDIA-2027-TVONLINE-3"],
      startDate: ["2026-09-30T00:00:00.000+0000"], deadlineDate: ["2027-09-15T00:00:00.000+0000", "2026-11-10T00:00:00.000+0000", "2027-02-10T00:00:00.000+0000"],
    },
  };
  test("uses the next cut-off still ahead, at the start of the day in Brussels", () => {
    const r = mapEuTopic(topic, now)!;
    expect(r.key).toBe("import:eu-ftp:CREA-MEDIA-2027-TVONLINE-3");
    expect(r.closesAt!.toISOString()).toBe("2027-02-09T23:00:00.000Z");
    expect(r.opensAt!.toISOString()).toBe("2026-09-29T22:00:00.000Z");
    expect(r.timezone).toBe("Europe/Brussels");
    expect(r.summary).toContain("Creative Europe");
    expect(r.summary).toContain("more than one cut-off");
    expect(r.areas).toEqual(["social-impact"]);
    expect(r.area).toBe("research");
  });
  test("never invents a date", () => {
    const r = mapEuTopic({ ...topic, metadata: { ...topic.metadata, deadlineDate: [], startDate: [] } }, now)!;
    expect(r.closesAt).toBeNull();
    expect(r.opensAt).toBeNull();
  });
  test("rejects records without an official EU link or identifier", () => {
    expect(mapEuTopic({ metadata: { ...topic.metadata, url: ["https://example.com/x"] } }, now)).toBeNull();
    expect(mapEuTopic({ ...topic, metadata: { ...topic.metadata, identifier: [] } }, now)).toBeNull();
  });
  test("programme names", () => {
    expect(euProgramme("HORIZON-CL5-2027-D3-01").name).toBe("Horizon Europe");
    expect(euProgramme("XYZ-1").name).toBe("EU funding programme");
  });
});

describe("Grants.gov mapping", () => {
  test("maps a posted opportunity with US Eastern dates", () => {
    const r = mapGrantsGov({ id: "356893", number: "PAR-25-144", title: "Dissemination and Implementation Research in Health", agency: "National Institutes of Health", openDate: "10/29/2024", closeDate: "01/07/2028" })!;
    expect(r.key).toBe("import:grants-gov:356893");
    expect(r.officialUrl).toBe("https://www.grants.gov/search-results-detail/356893");
    expect(r.organiserName).toBe("National Institutes of Health");
    expect(r.closesAt!.toISOString()).toBe("2028-01-07T05:00:00.000Z");
    expect(r.summary).toContain("PAR-25-144");
  });
  test("decodes HTML entities in titles", () => {
    expect(mapGrantsGov({ id: "2", title: "Strengthening Moldova&rsquo;s Energy &amp; Trade" })!.title).toBe("Strengthening Moldova’s Energy & Trade");
  });
  test("empty close date stays empty; bad ids are dropped", () => {
    expect(mapGrantsGov({ id: "1", title: "X", closeDate: "" })!.closesAt).toBeNull();
    expect(mapGrantsGov({ id: "abc", title: "X" })).toBeNull();
    expect(usDate("2027-01-01")).toBeNull();
  });
});

describe("keys and slugs", () => {
  test("import keys are recognised; others are not", () => {
    expect(importSourceOf("import:grants-gov:1")).toBe("grants-gov");
    expect(importSourceOf("import:eu-ftp:HORIZON-1")).toBe("eu-ftp");
    expect(importSourceOf("fulbright")).toBeNull();
    expect(importSourceOf(null)).toBeNull();
  });
  test("slugs include the source id so imports never clash", () => {
    expect(importSlug({ title: "Same title", key: "import:grants-gov:1" })).not.toBe(importSlug({ title: "Same title", key: "import:grants-gov:2" }));
    expect(importSlug({ title: "TV & online", key: "import:eu-ftp:CREA-MEDIA-1" })).toBe("tv-and-online-crea-media-1");
  });
});
