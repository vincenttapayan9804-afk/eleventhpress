import { describe, expect, test } from "bun:test";
import {
  cleanListName, compareRefs, directoryAlertLabel, directoryAlertLink, normaliseSearch, organiserQuery, parseOrganiserQuery, reminderDue, validRef,
} from "./directory-saves";
import { calendarToken, readCalendarToken, validSaveInput } from "./directory-saves-server";

const DAY = 86_400_000;
const now = new Date("2026-12-06T00:00:00Z");
const inDays = (d: number) => new Date(now.getTime() + d * DAY);

describe("saved items", () => {
  test("refs are slugs or collection/slug", () => {
    expect(validRef("OPP", "erc-starting-grant-2027")).toBe(true);
    expect(validRef("OPP", "../etc")).toBe(false);
    expect(validRef("ORG", "think-tanks/chatham-house")).toBe(true);
    expect(validRef("ORG", "chatham-house")).toBe(false);
  });
  test("list names are tidied and default to Saved", () => {
    expect(cleanListName("  To   apply ")).toBe("To apply");
    expect(cleanListName("")).toBe("Saved");
    expect(cleanListName(42)).toBe("Saved");
    expect(cleanListName("x".repeat(80))).toHaveLength(40);
  });
  test("bad save input is refused", () => {
    expect(validSaveInput({ kind: "OPP", ref: "a-b", title: "A" })).not.toBeNull();
    expect(validSaveInput({ kind: "OPP", ref: "a-b", title: "" })).toBeNull();
    expect(validSaveInput({ kind: "XYZ", ref: "a-b", title: "A" })).toBeNull();
  });
});

describe("deadline reminders", () => {
  test("nothing far out, nothing after closing", () => {
    expect(reminderDue(inDays(45), [], now).send).toBeNull();
    expect(reminderDue(inDays(-1), [], now).send).toBeNull();
    expect(reminderDue(null, [], now).send).toBeNull();
  });
  test("30, 7 and 1 day reminders, each once", () => {
    expect(reminderDue(inDays(29), [], now)).toEqual({ send: 30, mark: [30] });
    expect(reminderDue(inDays(29), [30], now).send).toBeNull();
    expect(reminderDue(inDays(6.5), [30], now)).toEqual({ send: 7, mark: [30, 7] });
    expect(reminderDue(inDays(0.5), [30, 7], now)).toEqual({ send: 1, mark: [30, 7, 1] });
  });
  test("a late save gets only the nearest reminder", () => {
    expect(reminderDue(inDays(5), [], now)).toEqual({ send: 7, mark: [30, 7] });
  });
});

describe("saved searches and follows", () => {
  test("searches keep filters, not paging or sorting", () => {
    expect(normaliseSearch("KD_SEARCH", "?q=ai&area=scholarships&page=3&sort=newest&country=ph")).toBe("q=ai&area=scholarships&country=PH");
    expect(normaliseSearch("DIR_SEARCH", "dir=think-tanks&country=de&page=2")).toBe("dir=think-tanks&country=DE");
    expect(normaliseSearch("KD_SEARCH", "nonsense=1")).toBe("");
  });
  test("labels read plainly", () => {
    expect(directoryAlertLabel("KD_SEARCH", "area=scholarships&country=PH")).toBe("New opportunities: Scholarships · open to Philippines");
    expect(directoryAlertLabel("KD_SEARCH", "all")).toBe("New opportunities");
    expect(directoryAlertLabel("DIR_SEARCH", "dir=think-tanks&country=DE")).toBe("New organisations: Think tanks & policy · Germany");
    expect(directoryAlertLabel("KD_ORGANISER", "UNESCO|unesco.org")).toBe("New opportunities from UNESCO");
  });
  test("links open the matching search, newest first", () => {
    expect(directoryAlertLink("KD_SEARCH", "area=scholarships")).toBe("/directory?area=scholarships&sort=newest");
    expect(directoryAlertLink("DIR_SEARCH", "dir=think-tanks&country=DE")).toBe("/directories/think-tanks?country=DE&sort=newest");
  });
  test("follows match by name or website", () => {
    expect(organiserQuery("European Research Council", "https://www.erc.europa.eu/funding")).toBe("European Research Council|erc.europa.eu");
    expect(parseOrganiserQuery("A|b.org")).toEqual({ name: "A", host: "b.org" });
    expect(parseOrganiserQuery("A")).toEqual({ name: "A", host: null });
    expect(organiserQuery("X | Y", "not a url")).toBe("X   Y");
  });
});

describe("calendar link and compare", () => {
  test("calendar token round-trips and can't be forged", () => {
    const t = calendarToken("user_123");
    expect(readCalendarToken(t)).toBe("user_123");
    expect(readCalendarToken(`${Buffer.from("user_999").toString("base64url")}.${t.split(".")[1]}`)).toBeNull();
    expect(readCalendarToken("junk")).toBeNull();
  });
  test("compare takes up to four valid, distinct refs", () => {
    expect(compareRefs("OPP", "a,b,a,c,d,e")).toEqual(["a", "b", "c", "d"]);
    expect(compareRefs("ORG", "think-tanks/x,bad,repositories/y")).toEqual(["think-tanks/x", "repositories/y"]);
  });
});
