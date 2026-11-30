import { db } from "@/lib/db";
import { emailLiveMode } from "@/lib/email";
import { ratelimitLiveMode } from "@/lib/ratelimit";
import { meilisearchLiveMode } from "@/lib/meilisearch";
import { zenodoLiveMode } from "@/lib/zenodo";
import { listPaymentProviders } from "@/lib/payments";
import { usingBlob } from "@/lib/storage";
import { anyLLMAvailable } from "@/lib/llm";
import { virustotalLiveMode } from "@/lib/virustotal";
import { ithenticateLiveMode } from "@/lib/ithenticate";

export type ComponentState = "operational" | "degraded" | "down" | "limited";

export interface ComponentStatus {
  key: string;
  name: string;
  state: ComponentState;
  detail: string;
  /** Only shown to platform administrators: reveals how the platform is configured. */
  internal?: boolean;
  /** Measured response time of this check, when it is a live probe. */
  ms?: number;
}

/** Name used in MaintenanceRun for the last finished daily maintenance run. */
export const DAILY_RUN_MARKER = "cron:sweep-all";
/** A probe slower than this counts as degraded. */
export const SLOW_MS = 1500;

/** Time a real read against the database; state from how long it took. */
async function probe(read: () => Promise<unknown>): Promise<{ ok: boolean; ms: number }> {
  const t = Date.now();
  try {
    await read();
    return { ok: true, ms: Date.now() - t };
  } catch {
    return { ok: false, ms: Date.now() - t };
  }
}

/** State of the daily maintenance job from when it last finished. */
export function dailyRunState(last: Date | null, now: Date): { state: ComponentState; detail: string } {
  if (!last) return { state: "limited", detail: "No daily run recorded yet" };
  const hours = (now.getTime() - last.getTime()) / 3_600_000;
  if (hours <= 36) return { state: "operational", detail: "Daily maintenance ran in the last day" };
  return { state: "degraded", detail: "The daily maintenance run is late" };
}

/**
 * What the public may see. Rows that describe configuration (payments mode,
 * sign-in protection) are dropped, and a component that is merely "limited"
 * by configuration gets a neutral note instead of the reason, so the public
 * page never tells anyone which protections or providers are switched off.
 */
export function publicView<T extends { components: ComponentStatus[] }>(s: T): T {
  return {
    ...s,
    components: s.components
      .filter((c) => !c.internal)
      .map(({ internal: _internal, ms, ...c }) => ({
        ...c,
        // Only the overall database response time is public; per-feature timings stay internal.
        ...(c.key === "database" && ms != null ? { ms } : {}),
        ...(c.state === "limited" ? { detail: PUBLIC_LIMITED[c.key] ?? "Available with reduced features" } : {}),
      })),
  };
}

const PUBLIC_LIMITED: Record<string, string> = {
  email: "Some notification emails may be delayed",
  doi: "DOIs are being assigned on a delayed schedule",
  storage: "Uploads are available with reduced features",
  ai: "Some AI-assisted features are unavailable",
  jobs: "Waiting for the first daily run",
};

/**
 * Health of each part of the platform, for /status and GET /api/health.
 * Only states and plain-language notes — never configuration values.
 * Public callers get publicView() of this; the full list is for platform admins.
 */
export async function systemStatus(): Promise<{ overall: ComponentState; checkedAt: string; components: ComponentStatus[] }> {
  const components: ComponentStatus[] = [];

  const t = Date.now();
  try {
    await db.$queryRaw`SELECT 1`;
    const ms = Date.now() - t;
    components.push({ key: "database", name: "Database", state: ms > SLOW_MS ? "degraded" : "operational", detail: `Responding in ${ms} ms`, ms });
  } catch {
    components.push({ key: "database", name: "Database", state: "down", detail: "Not responding" });
  }

  components.push({
    key: "website",
    name: "Website and reading",
    state: components[0].state === "down" ? "down" : "operational",
    detail: components[0].state === "down" ? "Articles can't be loaded right now" : "Articles, search and downloads",
  });

  const dbDown = components[0].state === "down";
  const [accounts, review, lastRun] = await Promise.all([
    dbDown ? null : probe(() => db.user.findFirst({ select: { id: true } })),
    dbDown ? null : probe(() => db.article.findFirst({ select: { id: true } })),
    dbDown ? null : db.maintenanceRun.findUnique({ where: { name: DAILY_RUN_MARKER } }).catch(() => null),
  ]);
  const probed = (key: string, name: string, p: { ok: boolean; ms: number } | null, okDetail: string, downDetail: string): ComponentStatus =>
    !p || !p.ok
      ? { key, name, state: "down", detail: downDetail }
      : { key, name, state: p.ms > SLOW_MS ? "degraded" : "operational", detail: okDetail, ms: p.ms };
  components.push(probed("accounts", "Sign-in and accounts", accounts, "Accounts can sign in", "Sign-in isn't available right now"));
  components.push(probed("review", "Submissions and peer review", review, "Manuscripts and reviews are available", "Submissions can't be opened right now"));

  components.push({
    key: "storage",
    name: "File storage",
    state: usingBlob() ? "operational" : "limited",
    detail: usingBlob() ? "Uploads and downloads are working" : "Cloud file storage isn't configured",
  });

  components.push({
    key: "email",
    name: "Email delivery",
    state: emailLiveMode() ? "operational" : "limited",
    detail: emailLiveMode() ? "Notifications and account emails are being sent" : "Email sending isn't configured",
  });

  const providers = listPaymentProviders();
  const live = providers.filter((p) => p.liveMode);
  components.push({
    key: "payments",
    internal: true,
    name: "Payments",
    state: live.length ? "operational" : "limited",
    detail: live.length ? `${live.map((p) => p.label).join(", ")}` : "Running in test mode",
  });

  components.push({
    key: "doi",
    name: "DOI registration",
    state: zenodoLiveMode() ? "operational" : "limited",
    detail: zenodoLiveMode() ? "DOIs are minted on publication" : "Running in test mode",
  });

  components.push({
    key: "search",
    name: "Search",
    state: "operational",
    detail: meilisearchLiveMode() ? "Full-text and semantic search" : "Built-in search",
  });

  components.push({
    key: "ai",
    name: "AI-assisted features",
    state: anyLLMAvailable() ? "operational" : "limited",
    detail: anyLLMAvailable() ? "Research assistant and writing aids are available" : "No AI provider is configured",
  });

  const run = dailyRunState(lastRun?.completedAt ?? null, new Date());
  components.push({ key: "jobs", internal: true, name: "Scheduled jobs", ...run });

  components.push({
    key: "malware",
    internal: true,
    name: "Malware scanning",
    state: virustotalLiveMode() ? "operational" : "limited",
    detail: virustotalLiveMode() ? "Uploads are scanned" : "Scanning key isn't set; files are marked not scanned",
  });

  components.push({
    key: "integrity",
    internal: true,
    name: "Similarity checks",
    state: ithenticateLiveMode() ? "operational" : "limited",
    detail: ithenticateLiveMode() ? "iThenticate is connected" : "iThenticate isn't connected; the built-in check is used",
  });

  components.push({
    key: "security",
    internal: true,
    name: "Sign-in protection",
    state: ratelimitLiveMode() ? "operational" : "limited",
    detail: ratelimitLiveMode() ? "Rate limiting and instant sign-out are active" : "Rate limiting isn't configured",
  });

  const overall: ComponentState = components.some((c) => c.state === "down")
    ? "down"
    : components.some((c) => c.state === "degraded")
      ? "degraded"
      : "operational";
  return { overall, checkedAt: new Date().toISOString(), components };
}
