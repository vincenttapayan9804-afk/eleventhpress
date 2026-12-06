import { describe, expect, test } from "bun:test";
import { ccfMoment, euProgramme, importSlug, importSourceOf, longDate, mapCcf, mapEuTopic, mapGrantsGov, mapNsf, parseRss, titleKey, usDate, utcOffset } from "./knowledge-directory-imports";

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

describe("conference deadlines (ccf-deadlines)", () => {
  const now = new Date("2026-12-06T00:00:00Z");
  const conf = {
    title: "ICML", description: "International Conference on Machine Learning", sub: "AI", rank: { ccf: "A", core: "A*" },
    confs: [
      { year: 2026, id: "icml26", link: "https://icml.cc/Conferences/2026", timezone: "UTC-12", timeline: [{ deadline: "2026-01-28 23:59:59" }], place: "Seoul" },
      { year: 2027, id: "icml27", link: "https://icml.cc/Conferences/2027", timezone: "AoE", date: "July 2027", place: "Rio de Janeiro, Brazil",
        timeline: [{ abstract_deadline: "2027-01-20 23:59:59", deadline: "2027-01-27 23:59:59" }] },
    ],
  };

  test("reads offsets, including Anywhere on Earth and half hours", () => {
    expect(utcOffset("UTC-12")).toBe(-720);
    expect(utcOffset("AoE")).toBe(-720);
    expect(utcOffset("UTC+8")).toBe(480);
    expect(utcOffset("UTC+5:30")).toBe(330);
    expect(utcOffset("TBD")).toBeNull();
    expect(ccfMoment("2027-01-27 23:59:59", -720)?.toISOString()).toBe("2027-01-28T11:59:59.000Z");
    expect(ccfMoment("TBD", 0)).toBeNull();
  });

  test("lists only the next deadline still ahead, with the conference's own link", () => {
    const r = mapCcf(conf, now)!;
    expect(r.key).toBe("import:ccfddl:icml27");
    expect(r.title).toBe("ICML 2027: call for papers");
    expect(r.closesAt?.toISOString()).toBe("2027-01-28T11:59:59.000Z");
    expect(r.timezone).toBe("Etc/GMT+12");
    expect(r.officialUrl).toBe("https://icml.cc/Conferences/2027");
    expect(r.area).toBe("events");
    expect(r.areas).toContain("digital");
    expect(r.summary).toContain("abstract");
    expect(r.summary).toContain("CCF A");
  });

  test("no listing when every deadline has passed or none is published", () => {
    expect(mapCcf({ ...conf, confs: [conf.confs[0]] }, now)).toBeNull();
    expect(mapCcf({ title: "X", confs: [{ year: 2027, link: "https://x.org", timezone: "UTC", timeline: [{ deadline: "TBD" }] }] }, now)).toBeNull();
  });
});

describe("NSF feeds", () => {
  const xml = `<rss><channel><item><title>Physics Frontiers Centers (PFC)</title><link>https://www.nsf.gov/funding/opportunities/pfc-physics-frontiers-centers/nsf27-502/solicitation</link><description><![CDATA[ Full Proposal Deadline Date: December 9, 2026<br/> ]]></description></item>
  <item><title>Not NSF</title><link>https://example.org/x</link><description>x</description></item></channel></rss>`;

  test("maps NSF funding pages and keeps the stated deadline", () => {
    const items = parseRss(xml);
    expect(items).toHaveLength(2);
    const r = mapNsf(items[0])!;
    expect(r.key).toBe("import:nsf:pfc-physics-frontiers-centers");
    expect(r.officialUrl).toBe("https://www.nsf.gov/funding/opportunities/pfc-physics-frontiers-centers/nsf27-502");
    expect(r.summary).toContain("NSF 27-502");
    expect(r.closesAt).not.toBeNull();
    expect(mapNsf(items[1])).toBeNull();
    expect(longDate("December 9, 2026")).toBe("2026-12-09");
    expect(titleKey("Physics Frontiers Centers (PFC)")).toBe("physics frontiers centers pfc");
  });

  test("knows every import source", () => {
    expect(importSourceOf("import:ccfddl:icml27")).toBe("ccfddl");
    expect(importSourceOf("import:nsf:pfc")).toBe("nsf");
    expect(importSourceOf("import:other:1")).toBeNull();
  });
});
