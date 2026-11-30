/** Which database steps a build may run. Pure, so it can be tested. */
export function dbStepsFor(env: Record<string, string | undefined>): { push: boolean; maintenance: boolean; reason: string } {
  if (env.VERCEL_ENV === "preview" && env.PREVIEW_DB_ISOLATED !== "1") {
    return { push: false, maintenance: false, reason: "preview build: shares the live database, so no schema push and no maintenance (set PREVIEW_DB_ISOLATED=1 once previews have their own database)" };
  }
  return { push: true, maintenance: true, reason: env.VERCEL_ENV === "preview" ? "preview build with its own database: schema push and maintenance" : "schema push and maintenance" };
}
