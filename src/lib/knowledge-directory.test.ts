import { describe, expect, test } from "bun:test";
import {
  AREA_KEYS, COUNTRY_CODES, SORTS, DIRECTORY_AREAS, LAUNCH_AREA_KEYS, completeness, daysLeft, directoryQueryString, missingFields, needsRecheck,
  opportunityFingerprint, opportunityInputSchema, opportunityJsonLd, opportunityStatus, parseDirectoryQuery, slugify,
  submissionSchema, verifyIssues, opportunityIcs, directoryRss, deadlineToUtc, zonedToUtc, utcToZoned, type CompletenessInput,
} from "./knowledge-directory";

const d = (s: string) => new Date(s + "T00:00:00.000Z");
const now = d("2026-12-05");

describe("areas", () => {
  test("all 15 areas with unique keys", () => {
    expect(DIRECTORY_AREAS.length).toBe(15);
    expect(new Set(AREA_KEYS).size).toBe(15);
  });
  test("four launch areas", () => expect([...LAUNCH_AREA_KEYS].sort()).toEqual(["events", "free-learning", "research", "scholarships"]));
  test("every area has subtypes", () => DIRECTORY_AREAS.forEach((a) => expect(a.subtypes.length).toBeGreaterThan(5)));
});

describe("status is calculated", () => {
  const base = { publishState: "PUBLISHED", opensAt: null, closesAt: null, rolling: false, endsAt: null };
  test("no dates → open", () => expect(opportunityStatus(base, now)).toBe("OPEN"));
  test("suspended wins", () => expect(opportunityStatus({ ...base, publishState: "SUSPENDED", closesAt: d("2027-01-01") }, now)).toBe("SUSPENDED"));
  test("future opening → upcoming", () => expect(opportunityStatus({ ...base, opensAt: d("2027-01-01") }, now)).toBe("UPCOMING"));
  test("past deadline → closed", () => expect(opportunityStatus({ ...base, closesAt: d("2026-12-01") }, now)).toBe("CLOSED"));
  test("rolling ignores the deadline", () => expect(opportunityStatus({ ...base, closesAt: d("2026-12-01"), rolling: true }, now)).toBe("OPEN"));
  test("finished event with no deadline → closed", () => expect(opportunityStatus({ ...base, endsAt: d("2026-11-01") }, now)).toBe("CLOSED"));
});

describe("daysLeft", () => {
  test("counts calendar days", () => expect(daysLeft(d("2026-12-15"), now)).toBe(10));
  test("later today is 0, tomorrow is 1", () => {
    const at = new Date("2026-12-05T07:00:00Z");
    expect(daysLeft(new Date("2026-12-05T23:59:59Z"), at)).toBe(0);
    expect(daysLeft(new Date("2026-12-06T08:00:00Z"), at)).toBe(1);
  });
  test("uses the organiser's zone", () => {
    // 20:00 UTC on 5 Dec is already 6 Dec in Manila, so a Manila deadline of 6 Dec closes "today".
    expect(daysLeft(new Date("2026-12-06T15:59:59Z"), new Date("2026-12-05T20:00:00Z"), "Asia/Manila")).toBe(0);
  });
  test("past → null", () => expect(daysLeft(d("2026-12-01"), now)).toBeNull());
  test("none → null", () => expect(daysLeft(null, now)).toBeNull());
});

describe("slugify and fingerprint", () => {
  test("slug", () => expect(slugify("Chevening Scholarships 2027–28 (UK)")).toBe("chevening-scholarships-2027-28-uk"));
  test("accents and ampersands", () => expect(slugify("Études & Recherche")).toBe("etudes-and-recherche"));
  test("same call, different wording → same fingerprint", () => {
    const a = opportunityFingerprint("The Fulbright Programme for Students", "Fulbright Commission", d("2027-02-01"));
    const b = opportunityFingerprint("Fulbright Program — Students!", "fulbright commission", d("2027-02-01"));
    expect(a).toBe(b);
  });
  test("different deadline → different fingerprint", () => {
    expect(opportunityFingerprint("X Award", "Org", d("2027-02-01"))).not.toBe(opportunityFingerprint("X Award", "Org", d("2028-02-01")));
  });
  test("rolling marker", () => expect(opportunityFingerprint("X", "Y", null, true).endsWith("|rolling")).toBe(true));
});

const valid = {
  title: "Example Research Fellowship",
  summary: "A two-year research fellowship for early-career scientists working on climate.",
  area: "research",
  organiserName: "Example Foundation",
  officialUrl: "https://example.org/fellowship",
};

describe("validation", () => {
  test("minimal listing passes with defaults", () => {
    const r = opportunityInputSchema.safeParse(valid);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.funding).toBe("NOT_STATED");
      expect(r.data.areas).toEqual([]);
      expect(r.data.closesAt).toBeNull();
    }
  });
  test("rejects non-web links", () => expect(opportunityInputSchema.safeParse({ ...valid, officialUrl: "javascript:alert(1)" }).success).toBe(false));
  test("rejects unknown area", () => expect(opportunityInputSchema.safeParse({ ...valid, area: "nope" }).success).toBe(false));
  test("rejects closing before opening", () => {
    expect(opportunityInputSchema.safeParse({ ...valid, opensAt: "2027-03-01", closesAt: "2027-01-01" }).success).toBe(false);
  });
  test("fee yes needs a note", () => expect(opportunityInputSchema.safeParse({ ...valid, hasFee: true }).success).toBe(false));
  test("bad time zone", () => expect(opportunityInputSchema.safeParse({ ...valid, timezone: "Mars/Base" }).success).toBe(false));
  test("country codes upper-cased", () => {
    const r = opportunityInputSchema.safeParse({ ...valid, eligibleCountries: ["ph", "worldwide"] });
    expect(r.success && r.data.eligibleCountries).toEqual(["PH", "WORLDWIDE"]);
  });
  test("submission honeypot blocks bots", () => {
    expect(submissionSchema.safeParse({ ...valid, website: "spam" }).success).toBe(false);
    expect(submissionSchema.safeParse({ ...valid }).success).toBe(true);
  });
});

const complete: CompletenessInput = {
  title: "T", summary: "S", howToApply: "Apply online", organiserName: "Org", officialUrl: "https://x.org",
  eligibleCountries: ["WORLDWIDE"], eligibilityNote: null, levels: ["MASTERS"], closesAt: d("2027-01-01"), rolling: false,
  startsAt: null, funding: "FULLY_FUNDED", fundingNote: null, coverage: ["TUITION"], hasFee: false,
};

describe("completeness and verification gate", () => {
  test("complete listing", () => {
    expect(missingFields(complete)).toEqual([]);
    expect(completeness(complete)).toBe(100);
  });
  test("unknown fee counts as missing", () => expect(missingFields({ ...complete, hasFee: null })).toContain("Participation fee (yes or no)"));
  test("cannot verify without evidence", () => expect(verifyIssues({ ...complete, evidenceUrl: null }).length).toBe(1));
  test("can verify when complete with evidence", () => expect(verifyIssues({ ...complete, evidenceUrl: "https://x.org/p" })).toEqual([]));
  test("recheck after 30 days", () => {
    expect(needsRecheck(d("2026-11-01"), now)).toBe(true);
    expect(needsRecheck(d("2026-11-20"), now)).toBe(false);
    expect(needsRecheck(null, now)).toBe(true);
  });
});

describe("query parsing", () => {
  test("defaults", () => {
    const q = parseDirectoryQuery({});
    expect(q).toMatchObject({ q: "", area: null, status: "open", sort: "deadline", page: 1 });
  });
  test("drops unknown values", () => {
    const q = parseDirectoryQuery({ area: "evil", funding: "FULLY_FUNDED,HACK", country: "zzz", page: "-3" });
    expect(q.area).toBeNull();
    expect(q.funding).toEqual(["FULLY_FUNDED"]);
    expect(q.country).toBeNull();
    expect(q.page).toBe(1);
  });
  test("subject, language, fee and every sort", () => {
    const q = parseDirectoryQuery({ field: "Computer Science", language: "FR", fee: "none", sort: "organiser" });
    expect(q).toMatchObject({ field: "computer science", language: "fr", fee: "none", sort: "organiser" });
    expect(directoryQueryString(q)).toBe("?field=computer+science&language=fr&fee=none&sort=organiser");
    expect(parseDirectoryQuery({ field: "<script>", language: "fra", fee: "yes", sort: "evil" })).toMatchObject({ field: null, language: null, fee: null, sort: "deadline" });
    for (const s of SORTS) expect(parseDirectoryQuery({ sort: s }).sort).toBe(s);
  });
  test("country list is complete and has no duplicates", () => {
    expect(COUNTRY_CODES.length).toBeGreaterThan(240);
    expect(new Set(COUNTRY_CODES).size).toBe(COUNTRY_CODES.length);
    for (const c of ["PH", "NG", "IN", "BR", "US", "GB", "XK", "PS"]) expect(COUNTRY_CODES).toContain(c);
  });
  test("round trip", () => {
    const q = parseDirectoryQuery({ q: "climate", area: "research", funding: ["fully_funded"], country: "ph", page: "2" });
    expect(directoryQueryString(q)).toBe("?q=climate&area=research&funding=FULLY_FUNDED&country=PH&page=2");
  });
  test("empty query string", () => expect(directoryQueryString(parseDirectoryQuery({}))).toBe(""));
});

describe("structured data", () => {
  const base = {
    slug: "x", title: "X", summary: "S", organiserName: "Org", organiserUrl: null, officialUrl: "https://x.org", format: "VIRTUAL",
    location: null, opensAt: null, closesAt: null, startsAt: d("2027-03-01"), endsAt: null, funding: "FREE_ACCESS", fundingNote: null,
    hasFee: false, updatedAt: now,
  };
  test("events become Event with online attendance", () => {
    const j = opportunityJsonLd({ ...base, area: "events" }, "https://e.com/directory/x");
    expect(j["@type"]).toBe("Event");
    expect(j.eventAttendanceMode).toBe("https://schema.org/OnlineEventAttendanceMode");
    expect(j.isAccessibleForFree).toBe(true);
  });
  test("scholarships describe a grant with a funder", () => {
    const j = opportunityJsonLd({ ...base, area: "scholarships", closesAt: d("2027-01-01") }, "https://e.com/directory/x") as { "@type": string; about: Record<string, unknown> };
    expect(j["@type"]).toBe("WebPage");
    expect(j.about["@type"]).toBe("MonetaryGrant");
    expect(j.about.funder).toBeDefined();
  });
});

describe("calendar file", () => {
  const base = { id: "abc", title: "Big, Important; Fellowship", organiserName: "Org", officialUrl: "https://x.org", closesAt: d("2027-01-15"), startsAt: null, endsAt: null, location: null, updatedAt: now };
  test("deadline becomes an all-day entry with a reminder", () => {
    const ics = opportunityIcs(base, "https://e.com/directory/x", now)!;
    expect(ics).toContain("DTSTART;VALUE=DATE:20270115");
    expect(ics).toContain("DTEND;VALUE=DATE:20270116");
    expect(ics).toContain("TRIGGER:-P2D");
    expect(ics).toContain("SUMMARY:Deadline: Big\\, Important\; Fellowship");
    expect(ics.split("\r\n").every((l) => new TextEncoder().encode(l).length <= 75)).toBe(true);
  });
  test("event uses its start time", () => expect(opportunityIcs({ ...base, startsAt: new Date("2027-03-01T09:00:00Z") }, "u", now)).toContain("DTSTART:20270301T090000Z"));
  test("no dates → no file", () => expect(opportunityIcs({ ...base, closesAt: null }, "u", now)).toBeNull());
});

describe("feed", () => {
  test("escapes and links", () => {
    const xml = directoryRss([{ slug: "a-b", title: "A & B <x>", summary: "S", organiserName: "O", area: "research", closesAt: d("2027-01-01"), createdAt: now }], "https://e.com", "Site");
    expect(xml).toContain("<title>A &amp; B &lt;x&gt;</title>");
    expect(xml).toContain("<link>https://e.com/directory/a-b</link>");
    expect(xml).toContain("Deadline: 2027-01-01");
  });
});

describe("time zones", () => {
  test("Manila deadline is 8 hours ahead of UTC", () => expect(deadlineToUtc("2027-01-15", "Asia/Manila").toISOString()).toBe("2027-01-15T15:59:59.000Z"));
  test("New York in winter is 5 hours behind", () => expect(zonedToUtc("2027-01-15T09:00", "America/New_York").toISOString()).toBe("2027-01-15T14:00:00.000Z"));
  test("New York in summer is 4 hours behind", () => expect(zonedToUtc("2027-07-15T09:00", "America/New_York").toISOString()).toBe("2027-07-15T13:00:00.000Z"));
  test("no zone means UTC", () => expect(deadlineToUtc("2027-01-15", null).toISOString()).toBe("2027-01-15T23:59:59.000Z"));
  test("round trip back to the form", () => {
    expect(utcToZoned("2027-01-15T15:59:59.000Z", "Asia/Manila")).toBe("2027-01-15");
    expect(utcToZoned("2027-01-15T14:00:00.000Z", "America/New_York", true)).toBe("2027-01-15T09:00");
  });
});
