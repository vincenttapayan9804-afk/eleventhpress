import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { collectionByKey } from "../collections";
import { ROR_JOBS, hostKey, mapDoaj, mapOpenAlexPublisher, mapRe3, mapRor, parseRe3List, trimText, websiteOf } from "./mappers";
import { iso2FromIso3 } from "./iso3";

const fx = (f: string) => readFileSync(join(import.meta.dir, "__fixtures__", f), "utf8");

function fitsCollection(r: { collection: string; category: string; details: { premium: Record<string, string> } }) {
  const c = collectionByKey(r.collection)!;
  expect(c.categories).toContain(r.category);
  for (const k of Object.keys(r.details.premium)) expect(c.premium, k).toContain(k);
}

describe("registry mappers", () => {
  test("ROR organisation", () => {
    const r = mapRor(JSON.parse(fx("ror-org.json")), ROR_JOBS[0])!;
    expect(r.name).toBe("University Mental Health Research Institute");
    expect(r.country).toBe("GR");
    expect(r.city).toBe("Athens");
    expect(r.sourceId).toBe("02d439m40");
    expect(r.summary).toBe("A university or education organisation based in Athens, Greece, established in 1989.");
    expect(r.licence).toContain("GeoNames");
    fitsCollection(r);
  });

  test("ROR skips inactive, website-less and government funders", () => {
    const base = JSON.parse(fx("ror-org.json"));
    expect(mapRor({ ...base, status: "withdrawn" }, ROR_JOBS[0])).toBeNull();
    expect(mapRor({ ...base, links: [] }, ROR_JOBS[0])).toBeNull();
    expect(mapRor({ ...base, types: ["funder", "government"] }, ROR_JOBS[3])).toBeNull();
  });

  test("re3data repository", () => {
    const r = mapRe3(fx("re3data-zenodo.xml"))!;
    expect(r.name).toBe("Zenodo");
    expect(r.url).toBe("https://zenodo.org/");
    expect(r.country).toBe("EU");
    expect(r.category).toBe("Scholarly collections");
    expect(r.details.premium["Persistent identifiers"]).toContain("DOI");
    expect(r.details.premium["Access policies"]).toContain("open");
    expect(r.summary.length).toBeLessThanOrEqual(322);
    fitsCollection(r);
    expect(parseRe3List("<list><repository><id>r3d100000001</id></repository><repository><id>r3d100000002</id></repository></list>")).toEqual(["r3d100000001", "r3d100000002"]);
  });

  test("DOAJ journal", () => {
    const r = mapDoaj(JSON.parse(fx("doaj-journal.json")))!;
    expect(r.name).toBe("Medical Laboratory Journal");
    expect(r.country).toBe("IR");
    expect(r.details.premium.Fees).toBe("No article processing charge");
    expect(r.details.premium["Peer-review policy"]).toBe("Double anonymous peer review");
    expect(r.licence).toContain("CC BY-SA");
    fitsCollection(r);
  });

  test("OpenAlex publisher", () => {
    const r = mapOpenAlexPublisher(JSON.parse(fx("openalex-publisher.json")))!;
    expect(r.name).toBe("Elsevier BV");
    expect(r.country).toBe("NL");
    expect(r.sourceId).toBe("P4310320990");
    fitsCollection(r);
  });

  test("helpers", () => {
    expect(websiteOf("javascript:alert(1)")).toBeNull();
    expect(websiteOf("ftp://x.org")).toBeNull();
    expect(hostKey("https://www.zenodo.org/x")).toBe("zenodo.org");
    expect(iso2FromIso3("DEU")).toBe("DE");
    expect(iso2FromIso3("EEC")).toBe("EU");
    expect(iso2FromIso3("AAA")).toBe("INTL");
    expect(trimText("word ".repeat(100), 50).endsWith("…")).toBe(true);
    expect(trimText("A first full sentence here. Then a much longer second sentence follows.", 40)).toBe("A first full sentence here.");
    expect(trimText("a".repeat(10), 20)).toBe("aaaaaaaaaa");
  });
});

describe("registry text clean-up", () => {
  test("decodes character codes and skips closed repositories", async () => {
    const { decodeEntities, isRetiredRepository } = await import("./mappers");
    expect(decodeEntities("Council&#039;s data &amp; tools &#x2014; open")).toBe("Council's data & tools — open");
    expect(decodeEntities("&bogus; stays")).toBe("&bogus; stays");
    expect(isRetiredRepository("<<<!!!<<< This repository is no longer available. >>>!!!>>> The data moved.")).toBe(true);
    expect(isRetiredRepository(">>>!!!<<< GeoConnections is closed now >>>!!!<<<")).toBe(true);
    expect(isRetiredRepository("An open repository for ocean data.")).toBe(false);
  });
});

describe("Wikidata and OpenAIRE", () => {
  test("Wikidata rows are grouped per item; unclear countries and missing names are skipped", async () => {
    const { mapWikidata, WIKIDATA_JOBS, wikidataQuery } = await import("./mappers");
    const job = WIKIDATA_JOBS[0];
    const v = (value: string) => ({ value });
    const rows = [
      { item: v("http://www.wikidata.org/entity/Q263016"), label: v("Chatham House"), site: v("https://www.chathamhouse.org/"), cc: v("GB"), inc: v("1920-01-01T00:00:00Z") },
      { item: v("http://www.wikidata.org/entity/Q263016"), label: v("Chatham House"), site: v("http://chathamhouse.org/"), cc: v("GB") },
      { item: v("http://www.wikidata.org/entity/Q1"), label: v("Two Countries Institute"), site: v("https://two.example/"), cc: v("FR") },
      { item: v("http://www.wikidata.org/entity/Q1"), label: v("Two Countries Institute"), site: v("https://two.example/"), cc: v("DE") },
      { item: v("http://www.wikidata.org/entity/Q2"), label: v("Q2"), site: v("https://noname.example/"), cc: v("US") },
      { item: v("http://www.wikidata.org/entity/Q3"), label: v("No Country Forum"), site: v("https://nc.example/") },
    ];
    const out = mapWikidata(rows, job);
    expect(out.length).toBe(1);
    const r = out[0];
    expect(r.name).toBe("Chatham House");
    expect(r.country).toBe("GB");
    expect(r.url).toBe("http://chathamhouse.org/");
    expect(r.summary).toBe("A think tank based in the United Kingdom, founded in 1920.");
    expect(r.details.facts["Wikidata ID"]).toBe("Q263016");
    expect(r.source).toBe("WIKIDATA");
    fitsCollection(r);
    expect(wikidataQuery("Q155271")).toContain("FILTER NOT EXISTS { ?item wdt:P576 [] }");
    for (const j of WIKIDATA_JOBS) fitsCollection({ ...r, collection: j.collection, category: j.category });
  });

  test("OpenAIRE repository", async () => {
    const { mapOpenAire } = await import("./mappers");
    const r = mapOpenAire({ id: "fairsharing_::abc", officialName: "The Data Platform for Plasma Technology", websiteUrl: "https://www.inptdat.de/", type: { value: "Data Repository" }, subjects: ["{NULL}", "Physics", "Materials Science"], accessRights: "open" }, "DE")!;
    expect(r.category).toBe("Research databases");
    expect(r.summary).toBe("A data repository in Germany, listed in the OpenAIRE Graph.");
    expect(r.details.premium.Disciplines).toBe("Physics, Materials Science");
    expect(r.licence).toContain("CC BY 4.0");
    fitsCollection(r);
    expect(mapOpenAire({ id: "x", officialName: "Institutional", websiteUrl: "https://i.example/", type: { value: "Institutional Repository" } }, "IT")!.summary).toBe("An institutional repository in Italy, listed in the OpenAIRE Graph.");
    expect(mapOpenAire({ id: "x", officialName: "No site" }, "DE")).toBeNull();
  });
});
