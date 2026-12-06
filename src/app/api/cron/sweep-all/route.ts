import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { DAILY_RUN_MARKER } from "@/lib/system-status";
import { sweepStuckAltTextJobs } from "@/lib/alt-text";
import { sweepStuckMalwareScans } from "@/lib/malware-scan-job";
import { sweepStuckBookProductionJobs } from "@/lib/book-production";
import { sweepStuckMagazineIssueProductionJobs } from "@/lib/magazine-production";
import { sweepStuckIntegrityChecks } from "@/lib/ithenticate";
import { sweepStuckNarrationJobs } from "@/lib/kokoro-tts";
import { sweepStuckTranscriptionJobs } from "@/lib/transcription";
import { purgeExpiredResearchData } from "@/lib/research-assistant";
import { sendNotificationDigests } from "@/lib/notification-digest";
import { sendReviewReminders } from "@/lib/review-reminders";
import { sendReadingAlerts } from "@/lib/reading-alerts";
import { sendDeadlineReminders, sendDirectoryAlerts } from "@/lib/directory-saves-server";
import { sendInvoiceReminders } from "@/lib/invoice-reminders";
import { sweepStudyGuides } from "@/lib/study-guide/server";
import { submitSitemapToIndexNow } from "@/lib/indexnow";
import { reindexStaleChunks } from "@/lib/chunk-reindex";
import { sendComplianceReminders } from "@/lib/compliance-reminders";
import { runSecurityAlerts } from "@/lib/security-alerts";
import { sweepExpiredRoles } from "@/lib/role-expiry";
import { reencryptStoredTokens } from "@/lib/field-key-rotation";
import { deliverPending } from "@/lib/webhooks";
import { retryFailedSocialPosts } from "@/lib/social-posting";
import { checkListingLinks, syncCatalogue } from "@/lib/knowledge-directory-server";

/**
 * GET /api/cron/sweep-all
 *
 * Dispatcher for the seven sweep jobs (alt-text, malware-scan, book,
 * magazine, ithenticate, narration, transcription) that each have their
 * own /api/cron/*-sweep route and sweep function, ready since the
 * feature they recover shipped, but were never added to vercel.json's
 * crons array — every one of those routes documents the same reason:
 * "pending confirmation of Hobby-tier cron-job count headroom" (Vercel's
 * free tier caps the number of registered cron jobs per project).
 *
 * Rather than resolve that by guessing at the account's plan, this route
 * calls all seven sweep functions directly and is itself the only new
 * vercel.json entry — one additional registered cron, not seven,
 * regardless of tier. The individual *-sweep routes are untouched and
 * still independently reachable for manual/targeted admin retries.
 *
 * Each sweep runs even if another throws (Promise.allSettled) — one
 * broken job type recovering shouldn't block recovery of the other six.
 * Same fail-closed CRON_SECRET gate as every other cron route.
 */
const SWEEPS = [
  { name: "altText", run: sweepStuckAltTextJobs },
  { name: "webhooks", run: () => deliverPending({ limit: 500 }) },
  { name: "socialPosts", run: retryFailedSocialPosts },
  { name: "malwareScan", run: sweepStuckMalwareScans },
  { name: "book", run: sweepStuckBookProductionJobs },
  { name: "magazine", run: sweepStuckMagazineIssueProductionJobs },
  { name: "ithenticate", run: sweepStuckIntegrityChecks },
  { name: "narration", run: sweepStuckNarrationJobs },
  { name: "transcription", run: sweepStuckTranscriptionJobs },
  // Not a stuck-job sweep: the Research Assistant's retention policy
  // (conversations inactive past RESEARCH_CHAT_RETENTION_DAYS, old feedback).
  { name: "researchRetention", run: () => purgeExpiredResearchData() },
  // Not a stuck-job sweep: every published article (platform and tenants)
  // gets its Research Study Guide ready to download, and guides built
  // without an LLM are queued for the LLM-written version.
  { name: "studyGuides", run: () => sweepStudyGuides(150_000) },
  // Not a stuck-job sweep: re-announce every sitemap URL to IndexNow
  // search engines so changed pages are recrawled promptly.
  { name: "indexNow", run: () => submitSitemapToIndexNow() },
  // Not a stuck-job sweep: re-index Research Assistant passages written
  // before the current splitter (sections, tables, equations), a batch a day.
  { name: "chunkReindex", run: () => reindexStaleChunks({ budgetMs: 150_000 }) },
  // Not a stuck-job sweep: a weekly nudge to the platform owner when a
  // policy review or device check in the Compliance Register is due.
  { name: "complianceReminders", run: () => sendComplianceReminders() },
  // Not a stuck-job sweep: a daily count-based check of the audit log that
  // tells the platform owner about unusual sign-in, role or deletion activity.
  { name: "securityAlerts", run: () => runSecurityAlerts() },
  // Not a stuck-job sweep: ends temporary role grants whose time has passed.
  { name: "roleExpiry", run: () => sweepExpiredRoles() },
  // Not a stuck-job sweep: after the field key is changed, seals stored account
  // tokens again with the new key so nobody has to reconnect.
  { name: "fieldKeyReencrypt", run: () => reencryptStoredTokens() },
  // Not a stuck-job sweep: publishes the Knowledge Directory's curated
  // catalogue, then suspends any live listing whose official page is gone.
  {
    name: "knowledgeDirectory",
    run: async () => ({
      catalogue: await syncCatalogue(),
      // The funding-call imports run separately: /api/cron/directory-imports.
      links: await checkListingLinks({ budgetMs: 90_000 }),
    }),
  },
  // The Global Directories' daily import runs separately, with the whole
  // time limit to itself: /api/cron/directory-imports.
  // Daily notification digest for people who chose one email a day.
  // Review invitation nudges, due-soon and overdue reminders, then the
  // daily notification digest — in that order, so a daily-summary user gets
  // today's reminders in it.
  {
    name: "reviewRemindersAndDigest",
    run: async () => ({
      reminders: await sendReviewReminders(),
      readingAlerts: await sendReadingAlerts(),
      // Saved searches, followed organisers and saved-deadline reminders (both directories).
      directoryAlerts: await sendDirectoryAlerts().catch((e) => ({ error: String(e) })),
      deadlineReminders: await sendDeadlineReminders().catch((e) => ({ error: String(e) })),
      invoiceReminders: await sendInvoiceReminders(),
      digest: await sendNotificationDigests(),
    }),
  },
] as const;

export const maxDuration = 300;

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return NextResponse.json({ error: "CRON_SECRET not configured" }, { status: 403 });
  }
  const auth = req.headers.get("authorization");
  if (auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  // Safety stop: a job still running after 270 seconds is reported as unfinished
  // (it carries on next time) so this run always finishes before the 300-second
  // limit and records itself, instead of being cut off by the platform.
  const outOfTime = new Promise<never>((_, reject) => setTimeout(() => reject(new Error("not finished in time today; continues on the next run")), 270_000).unref?.());
  const settled = await Promise.allSettled(SWEEPS.map((s) => Promise.race([s.run(), outOfTime])));
  const results = Object.fromEntries(
    settled.map((outcome, i) =>
      outcome.status === "fulfilled"
        ? [SWEEPS[i].name, outcome.value]
        : [SWEEPS[i].name, { error: outcome.reason instanceof Error ? outcome.reason.message : String(outcome.reason) }]
    )
  );
  const failed = settled.filter((o) => o.status === "rejected").length;
  // Mark the run as finished, for the "Scheduled jobs" row on /status.
  await db.maintenanceRun
    .upsert({ where: { name: DAILY_RUN_MARKER }, update: { completedAt: new Date() }, create: { name: DAILY_RUN_MARKER } })
    .catch((e) => console.error("[sweep-all] could not record the run", e));

  return NextResponse.json({ ok: failed === 0, failedSweeps: failed, results });
}
