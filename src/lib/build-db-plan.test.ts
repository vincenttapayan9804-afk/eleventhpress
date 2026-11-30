import { describe, expect, test } from "bun:test";
import { dbStepsFor } from "./build-db-plan";

describe("build database steps", () => {
  test("a preview build sharing the live database never writes to it", () => {
    expect(dbStepsFor({ VERCEL_ENV: "preview" })).toMatchObject({ push: false, maintenance: false });
    expect(dbStepsFor({ VERCEL_ENV: "preview", PREVIEW_DB_ISOLATED: "yes" })).toMatchObject({ push: false, maintenance: false });
  });
  test("a preview with its own database runs everything", () => {
    expect(dbStepsFor({ VERCEL_ENV: "preview", PREVIEW_DB_ISOLATED: "1" })).toMatchObject({ push: true, maintenance: true });
  });
  test("production and local builds are unchanged", () => {
    expect(dbStepsFor({ VERCEL_ENV: "production" })).toMatchObject({ push: true, maintenance: true });
    expect(dbStepsFor({})).toMatchObject({ push: true, maintenance: true });
  });
});
