import crypto from "node:crypto";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { notify } from "@/lib/notify";
import { parseDirectoryQuery } from "@/lib/knowledge-directory";
import { directoryWhere } from "@/lib/knowledge-directory-server";
import { parseDirQuery } from "@/lib/directories/query";
import { whereFor } from "@/lib/directories/server";
import {
  cleanListName, directoryAlertLabel, directoryAlertLink, isDirectoryAlertKind, MAX_SAVES, parseOrganiserQuery,
  reminderDue, reminderTitle, validRef, type SaveKind,
} from "@/lib/directory-saves";

const DAY = 86_400_000;

export interface SaveInput {
  kind: SaveKind;
  ref: string;
  title: string;
  data?: Record<string, unknown> | null;
  list?: string;
}

/** Keeps the stored snapshot small and plain (strings, numbers, booleans, null). */
function cleanData(d: unknown): Prisma.InputJsonValue | undefined {
  if (!d || typeof d !== "object" || Array.isArray(d)) return undefined;
  const out: Record<string, string | number | boolean | null> = {};
  for (const [k, v] of Object.entries(d as Record<string, unknown>).slice(0, 12)) {
    if (!/^[a-zA-Z]{1,24}$/.test(k)) continue;
    if (typeof v === "string") out[k] = v.slice(0, 300);
    else if (typeof v === "number" || typeof v === "boolean" || v === null) out[k] = v;
  }
  return out;
}

export function validSaveInput(x: unknown): SaveInput | null {
  if (!x || typeof x !== "object") return null;
  const i = x as Record<string, unknown>;
  const kind = i.kind === "OPP" || i.kind === "ORG" ? i.kind : null;
  if (!kind || !validRef(kind, i.ref)) return null;
  const title = typeof i.title === "string" ? i.title.trim().slice(0, 300) : "";
  if (!title) return null;
  return { kind, ref: i.ref as string, title, data: (i.data as Record<string, unknown>) ?? null, list: typeof i.list === "string" ? i.list : undefined };
}

export async function listSaves(userId: string) {
  return db.directorySave.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: MAX_SAVES });
}

/** Adds saves (skipping ones already there), up to the account limit. Returns how many were added. */
export async function addSaves(userId: string, items: SaveInput[]): Promise<number> {
  const existing = await db.directorySave.findMany({ where: { userId }, select: { kind: true, ref: true } });
  const have = new Set(existing.map((e) => `${e.kind}:${e.ref}`));
  const room = Math.max(0, MAX_SAVES - existing.length);
  const fresh = items.filter((i) => !have.has(`${i.kind}:${i.ref}`)).slice(0, room);
  if (!fresh.length) return 0;
  const res = await db.directorySave.createMany({
    data: fresh.map((i) => ({ userId, kind: i.kind, ref: i.ref, title: i.title, data: cleanData(i.data), list: cleanListName(i.list) })),
    skipDuplicates: true,
  });
  return res.count;
}

// ── Alerts: saved searches and followed organisers ─────────────────────────

/**
 * Sends due directory alerts (daily from /api/cron/sweep-all): new listings
 * since the alert last ran that match a saved search or a followed organiser
 * become one notification (email per the reader's preferences).
 */
export async function sendDirectoryAlerts(now = new Date()): Promise<{ checked: number; sent: number }> {
  const alerts = await db.readingAlert.findMany({ where: { kind: { in: ["KD_SEARCH", "DIR_SEARCH", "KD_ORGANISER"] } }, take: 5000 });
  let checked = 0;
  let sent = 0;
  for (const a of alerts) {
    if (!isDirectoryAlertKind(a.kind)) continue;
    const period = a.frequency === "DAILY" ? DAY : 7 * DAY;
    const since = a.lastSentAt ?? a.createdAt;
    if (now.getTime() - since.getTime() < period - 3_600_000) continue;
    checked++;
    let found: { title: string; link: string }[] = [];
    try {
      if (a.kind === "DIR_SEARCH") {
        const q = parseDirQuery(Object.fromEntries(new URLSearchParams(a.query)));
        const rows = await db.directoryRecord.findMany({
          where: { AND: [whereFor(q), { createdAt: { gt: since, lte: now } }] },
          select: { name: true, collection: true, slug: true },
          orderBy: { createdAt: "desc" },
          take: 10,
        });
        found = rows.map((r) => ({ title: r.name, link: `/directories/${r.collection}/${r.slug}` }));
      } else {
        let where: Prisma.OpportunityWhereInput;
        if (a.kind === "KD_SEARCH") {
          const q = parseDirectoryQuery(Object.fromEntries(new URLSearchParams(a.query)));
          where = { AND: [directoryWhere({ ...q, status: "open" }, now), { createdAt: { gt: since, lte: now } }] };
        } else {
          const { name, host } = parseOrganiserQuery(a.query);
          const who: Prisma.OpportunityWhereInput[] = [{ organiserName: { equals: name, mode: "insensitive" } }];
          if (host) who.push({ organiserUrl: { contains: host, mode: "insensitive" } });
          where = { publishState: "PUBLISHED", createdAt: { gt: since, lte: now }, OR: who };
        }
        const rows = await db.opportunity.findMany({ where, select: { title: true, slug: true }, orderBy: { createdAt: "desc" }, take: 10 });
        found = rows.map((r) => ({ title: r.title, link: `/directory/${r.slug}` }));
      }
    } catch (e) {
      console.error("[directory-alerts] alert failed", a.id, e);
      continue;
    }
    await db.readingAlert.update({ where: { id: a.id }, data: { lastSentAt: now } });
    if (!found.length) continue;
    await notify({
      userId: a.userId,
      type: "INFO",
      category: "ALERTS",
      link: found.length === 1 ? found[0].link : directoryAlertLink(a.kind, a.query),
      title: `${directoryAlertLabel(a.kind, a.query)}: ${found.length}${found.length === 10 ? "+" : ""} new`,
      message: found.map((f) => `“${f.title}”`).join(" · "),
    });
    sent++;
  }
  return { checked, sent };
}

// ── Deadline reminders for saved opportunities ─────────────────────────────

/** Emails readers 30, 7 and 1 day before a saved opportunity closes (daily from sweep-all). */
export async function sendDeadlineReminders(now = new Date()): Promise<{ checked: number; sent: number }> {
  const saves = await db.directorySave.findMany({ where: { kind: "OPP" }, select: { id: true, userId: true, ref: true, remindersSent: true }, take: 20_000 });
  if (!saves.length) return { checked: 0, sent: 0 };
  const slugs = [...new Set(saves.map((s) => s.ref))];
  const opps = new Map<string, { title: string; closesAt: Date | null; organiserName: string }>();
  for (let i = 0; i < slugs.length; i += 1000) {
    const rows = await db.opportunity.findMany({
      where: { slug: { in: slugs.slice(i, i + 1000) }, publishState: "PUBLISHED", rolling: false, closesAt: { gt: now, lte: new Date(now.getTime() + 31 * DAY) } },
      select: { slug: true, title: true, closesAt: true, organiserName: true },
    });
    for (const r of rows) opps.set(r.slug, r);
  }
  let sent = 0;
  for (const s of saves) {
    const o = opps.get(s.ref);
    if (!o) continue;
    const { send, mark } = reminderDue(o.closesAt, s.remindersSent, now);
    if (!send) continue;
    await db.directorySave.update({ where: { id: s.id }, data: { remindersSent: mark } });
    await notify({
      userId: s.userId,
      type: "WARNING",
      category: "ALERTS",
      link: `/directory/${s.ref}`,
      title: reminderTitle(send, o.title),
      message: `${o.organiserName}. You saved this opportunity. Check the exact closing time and apply only through the official page.`,
    });
    sent++;
  }
  return { checked: saves.length, sent };
}

// ── Private calendar feed ──────────────────────────────────────────────────

function secret(): string {
  return process.env.SESSION_SECRET || (process.env.NODE_ENV !== "production" ? "epip-dev-only-insecure-secret-do-not-use-in-prod" : "");
}

/** A signed, unguessable token for one reader's saved-deadlines calendar. */
export function calendarToken(userId: string): string {
  const mac = crypto.createHmac("sha256", secret()).update(`kd-calendar:${userId}`).digest("base64url").slice(0, 24);
  return `${Buffer.from(userId).toString("base64url")}.${mac}`;
}

export function readCalendarToken(token: string): string | null {
  const [encoded, mac] = (token || "").split(".");
  if (!encoded || !mac || !secret()) return null;
  let userId: string;
  try {
    userId = Buffer.from(encoded, "base64url").toString("utf8");
  } catch {
    return null;
  }
  const expected = calendarToken(userId).split(".")[1];
  if (mac.length !== expected.length) return null;
  return crypto.timingSafeEqual(Buffer.from(mac), Buffer.from(expected)) ? userId : null;
}

