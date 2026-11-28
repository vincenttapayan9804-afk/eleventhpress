import { describe, expect, test } from "bun:test";
import { planAutoAdopt } from "@/lib/compliance-auto-adopt";
import { POLICY_DRAFTS } from "@/lib/compliance-policy-drafts";

const long = "x ".repeat(400);
const d = (slug: string, body: string) => ({ slug, title: slug, body, covers: "" });

describe("one-time policy adoption plan", () => {
  test("every starting draft is ready to adopt (no open confirm notes)", () => {
    const rows = POLICY_DRAFTS.map((p, i) => ({ id: String(i), slug: p.slug, status: "DRAFT", body: p.body }));
    const plan = planAutoAdopt(POLICY_DRAFTS, rows, new Set());
    expect(plan.skipped).toEqual([]);
    expect(plan.adopt.length).toBe(POLICY_DRAFTS.length);
  });
  test("an unedited old draft is refreshed to the latest text before adoption", () => {
    const plan = planAutoAdopt([d("a", long + "new")], [{ id: "1", slug: "a", status: "DRAFT", body: long + "old" }], new Set());
    expect(plan.refresh.map((r) => r.id)).toEqual(["1"]);
    expect(plan.adopt).toEqual(["1"]);
  });
  test("a draft the owner edited keeps the owner's text", () => {
    const plan = planAutoAdopt([d("a", long + "new")], [{ id: "1", slug: "a", status: "DRAFT", body: long + "mine" }], new Set(["1"]));
    expect(plan.refresh).toEqual([]);
    expect(plan.adopt).toEqual(["1"]);
  });
  test("a draft with an open confirm note is never adopted", () => {
    const plan = planAutoAdopt([], [{ id: "1", slug: "own", status: "DRAFT", body: long + " [CONFIRM: who signs?]" }], new Set());
    expect(plan.adopt).toEqual([]);
    expect(plan.skipped[0].slug).toBe("own");
  });
  test("adopted and retired policies are left alone", () => {
    const plan = planAutoAdopt([d("a", long)], [{ id: "1", slug: "a", status: "ADOPTED", body: long }, { id: "2", slug: "b", status: "RETIRED", body: long }], new Set());
    expect(plan).toEqual({ refresh: [], adopt: [], skipped: [] });
  });
});
