import { describe, expect, test } from "bun:test";
import { CONTINENTS, INTERNATIONAL_GROUPS, MAP_LAYERS, internationalGroupOf, layerOf, layerWhere, regionOf } from "./map-layers";
import { DIRECTORY_COLLECTIONS } from "./collections";
import { parseWorldBank } from "./world-indicators";
import { mapRor } from "./importers/mappers";

describe("map layers", () => {
  test("every collection category belongs to exactly one layer or none, never two", () => {
    for (const c of DIRECTORY_COLLECTIONS) {
      for (const cat of c.categories) {
        const owners = MAP_LAYERS.filter((l) => l.match.some((m) => m.collection === c.key && (!m.categories || m.categories.includes(cat))));
        expect(owners.length).toBeLessThanOrEqual(1);
      }
    }
  });
  test("layerOf picks the right layer", () => {
    expect(layerOf("organizations", "Universities")).toBe("universities");
    expect(layerOf("organizations", "Government agencies")).toBe("government");
    expect(layerOf("research-centers", "Scientific facilities")).toBe("research");
    expect(layerOf("journals-publishers", "Open-access journals")).toBe("publishers");
    expect(layerOf("nowhere", "x")).toBe("other");
  });
  test("layerWhere with no keys covers every layer", () => {
    expect(layerWhere([]).length).toBe(MAP_LAYERS.flatMap((l) => l.match).length);
    expect(layerWhere(["universities"])).toEqual([{ collection: "organizations", category: { in: ["Universities"] } }]);
  });
});

describe("regions", () => {
  test("common countries have a continent and subregion", () => {
    expect(regionOf("PH")).toEqual({ continent: "Asia", subregion: "South-eastern Asia" });
    expect(regionOf("DE")?.continent).toBe("Europe");
    expect(regionOf("BR")?.continent).toBe("Americas");
    expect(regionOf("KE")?.continent).toBe("Africa");
    expect(regionOf("NZ")?.continent).toBe("Oceania");
    expect(regionOf("ZZ")).toBeNull();
    expect(CONTINENTS.length).toBe(5);
  });
});

describe("international bodies", () => {
  test("grouped by category first, then by having no single country", () => {
    expect(internationalGroupOf("organizations", "International institutions", "US")).toBe("multilateral");
    expect(internationalGroupOf("investors", "Development finance organizations", "GB")).toBe("development");
    expect(internationalGroupOf("repositories", "Research databases", "INTL")).toBe("networks");
    expect(internationalGroupOf("associations", "Academic societies", "INTL")).toBe("associations");
    expect(internationalGroupOf("ai-tools", "APIs", "EU")).toBe("transnational");
    expect(internationalGroupOf("organizations", "Universities", "US")).toBeNull();
    expect(INTERNATIONAL_GROUPS.length).toBe(5);
  });
});

describe("World Bank indicators", () => {
  test("keeps countries with a value and drops aggregates and gaps", () => {
    const json = [{ page: 1 }, [
      { country: { id: "PH" }, date: "2023", value: 117337368 },
      { country: { id: "1W" }, date: "2023", value: 8e9 },
      { country: { id: "DE" }, date: "2022", value: null },
    ]];
    expect(parseWorldBank(json)).toEqual({ PH: { value: 117337368, year: "2023" } });
    expect(parseWorldBank({ message: "error" })).toEqual({});
  });
});

describe("ROR coordinates and relationships", () => {
  test("stored when the registry gives them", () => {
    const r = mapRor({
      id: "https://ror.org/025sb3367", status: "active", types: ["education"],
      names: [{ types: ["ror_display"], value: "Gavar State University" }],
      links: [{ type: "website", value: "http://gsu.am/" }],
      locations: [{ geonames_details: { country_code: "AM", name: "Gavarr", lat: 40.35398, lng: 45.12386, country_subdivision_name: "Gegharkunik" } }],
      relationships: [{ type: "Parent", id: "https://ror.org/000000000", label: "Ministry" }],
    }, { key: "education", collection: "organizations", category: "Universities", noun: "A university" } as never)!;
    expect(r.details.geo).toEqual({ lat: 40.354, lng: 45.1239, region: "Gegharkunik" });
    expect(r.details.links).toEqual([{ type: "parent", id: "000000000", name: "Ministry" }]);
  });
});

describe("map links and network lines", () => {
  test("reads layer and city filters from a directory link, and drops unknown layers", async () => {
    const { parseDirQuery, dirQueryString, isFiltered } = await import("./query");
    const q = parseDirQuery({ layer: "ngos,bogus,ngos,research", city: " London ", country: "gb" });
    expect(q.layers).toEqual(["ngos", "research"]);
    expect(q.city).toBe("London");
    expect(isFiltered(q)).toBe(true);
    expect(dirQueryString(q)).toBe("?country=GB&layer=ngos%2Cresearch&city=London");
    expect(parseDirQuery({}).layers).toEqual([]);
  });

  test("keeps network lines with at least one end in the chosen layers, added up per pair", async () => {
    const { edgesFor } = await import("./map-layers");
    const edges = [
      { a: "DE", b: "US", la: "universities", lb: "research", n: 2 },
      { a: "DE", b: "US", la: "publishers", lb: "publishers", n: 5 },
      { a: "FR", b: "GB", la: "ngos", lb: "universities", n: 1 },
    ];
    expect(edgesFor(edges, [])).toEqual([{ a: "DE", b: "US", n: 7 }, { a: "FR", b: "GB", n: 1 }]);
    expect(edgesFor(edges, ["universities"])).toEqual([{ a: "DE", b: "US", n: 2 }, { a: "FR", b: "GB", n: 1 }]);
    expect(edgesFor(edges, ["investors"])).toEqual([]);
  });
});
