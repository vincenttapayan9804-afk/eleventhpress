import { describe, expect, test } from "bun:test";
import { simulationAllowed, stateMatches } from "./oauth-safety";

describe("OAuth state", () => {
  test("missing state on either side fails", () => {
    expect(stateMatches(null, "abc")).toBe(false);
    expect(stateMatches("abc", undefined)).toBe(false);
    expect(stateMatches("", "")).toBe(false);
  });
  test("must match exactly", () => {
    expect(stateMatches("abc", "abd")).toBe(false);
    expect(stateMatches("abc", "abcd")).toBe(false);
    expect(stateMatches("abc", "abc")).toBe(true);
  });
});

describe("simulated sign-in", () => {
  test("never on a deployed site", () => {
    expect(simulationAllowed({ NODE_ENV: "production" })).toBe(false);
    expect(simulationAllowed({ NODE_ENV: "development", VERCEL_ENV: "production" })).toBe(false);
    expect(simulationAllowed({ NODE_ENV: "development", VERCEL_ENV: "preview" })).toBe(false);
  });
  test("allowed for local development", () => {
    expect(simulationAllowed({ NODE_ENV: "development" })).toBe(true);
    expect(simulationAllowed({ NODE_ENV: "test" })).toBe(true);
  });
});

describe("ORCID permissions", () => {
  test("the free Public API asks only for /authenticate", async () => {
    const { orcidScope } = await import("./oauth-safety");
    expect(orcidScope({})).toBe("/authenticate");
    expect(orcidScope({ ORCID_MEMBER_API: "1" })).toBe("/authenticate /read-limited /activities/update");
  });
});
