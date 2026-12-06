import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionFromHeaders } from "@/lib/auth";
import { addSaves, calendarToken, listSaves, validSaveInput } from "@/lib/directory-saves-server";
import { cleanListName, MAX_LISTS, validRef, type SaveKind } from "@/lib/directory-saves";

export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "private, no-store" };

function shape(rows: Awaited<ReturnType<typeof listSaves>>) {
  return rows.map((r) => ({ kind: r.kind, ref: r.ref, title: r.title, data: r.data ?? {}, list: r.list, createdAt: r.createdAt.toISOString() }));
}

/**
 * The signed-in reader's saved opportunities and organisations.
 * GET · POST { items: [{ kind, ref, title, data?, list? }] } (adds; used for
 * saving and for merging a device's saved list into the account) ·
 * PATCH { kind, ref, list } (move to a list) or { rename: { from, to } } ·
 * DELETE ?kind=&ref= (one) or ?all=OPP|ORG (clear).
 */
export async function GET(req: NextRequest) {
  const session = getSessionFromHeaders(req.headers);
  // A guest gets a plain "not signed in" (not a 401), so every visit doesn't log an error in the browser.
  if (!session) return NextResponse.json({ signedIn: false }, { headers: noStore });
  const [rows, alerts] = await Promise.all([
    listSaves(session.userId),
    db.readingAlert.findMany({ where: { userId: session.userId, kind: { in: ["KD_SEARCH", "DIR_SEARCH", "KD_ORGANISER"] } }, select: { kind: true, query: true } }),
  ]);
  return NextResponse.json(
    { signedIn: true, items: shape(rows), follows: alerts.filter((a) => a.kind === "KD_ORGANISER").map((a) => a.query), calendarPath: `/directory/my-deadlines.ics?t=${calendarToken(session.userId)}` },
    { headers: noStore },
  );
}

export async function POST(req: NextRequest) {
  const session = getSessionFromHeaders(req.headers);
  if (!session) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as { items?: unknown[] };
  const items = (Array.isArray(b.items) ? b.items : []).slice(0, 500).map(validSaveInput).filter((x) => x !== null);
  if (!items.length) return NextResponse.json({ error: "Nothing to save" }, { status: 400 });
  const lists = new Set((await db.directorySave.findMany({ where: { userId: session.userId }, distinct: ["list"], select: { list: true } })).map((r) => r.list));
  for (const i of items) {
    const name = cleanListName(i.list);
    if (!lists.has(name) && lists.size >= MAX_LISTS) i.list = undefined;
    else lists.add(name);
  }
  const added = await addSaves(session.userId, items);
  return NextResponse.json({ added, items: shape(await listSaves(session.userId)) });
}

export async function PATCH(req: NextRequest) {
  const session = getSessionFromHeaders(req.headers);
  if (!session) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as { kind?: string; ref?: string; list?: string; rename?: { from?: string; to?: string } };
  if (b.rename) {
    await db.directorySave.updateMany({ where: { userId: session.userId, list: cleanListName(b.rename.from) }, data: { list: cleanListName(b.rename.to) } });
  } else {
    const kind = (b.kind === "OPP" || b.kind === "ORG" ? b.kind : null) as SaveKind | null;
    if (!kind || !validRef(kind, b.ref)) return NextResponse.json({ error: "Unknown item" }, { status: 400 });
    const name = cleanListName(b.list);
    const lists = new Set((await db.directorySave.findMany({ where: { userId: session.userId }, distinct: ["list"], select: { list: true } })).map((r) => r.list));
    if (!lists.has(name) && lists.size >= MAX_LISTS) return NextResponse.json({ error: `You can keep up to ${MAX_LISTS} lists` }, { status: 400 });
    await db.directorySave.updateMany({ where: { userId: session.userId, kind, ref: b.ref }, data: { list: name } });
  }
  return NextResponse.json({ items: shape(await listSaves(session.userId)) });
}

export async function DELETE(req: NextRequest) {
  const session = getSessionFromHeaders(req.headers);
  if (!session) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  const sp = req.nextUrl.searchParams;
  const all = sp.get("all");
  if (all === "OPP" || all === "ORG") {
    await db.directorySave.deleteMany({ where: { userId: session.userId, kind: all } });
  } else {
    const kind = sp.get("kind");
    const ref = sp.get("ref");
    if ((kind !== "OPP" && kind !== "ORG") || !validRef(kind, ref)) return NextResponse.json({ error: "Unknown item" }, { status: 400 });
    await db.directorySave.deleteMany({ where: { userId: session.userId, kind, ref } });
  }
  return NextResponse.json({ ok: true });
}
