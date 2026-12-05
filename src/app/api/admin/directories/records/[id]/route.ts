import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requirePlatformSuperAdmin } from "@/lib/tenant-auth";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  /** Take an entry down (or put it back). A hidden entry is never re-shown by a registry sync. */
  hidden: z.boolean(),
  reason: z.string().trim().max(500).optional(),
});

/** PATCH /api/admin/directories/records/[id] — hide or restore one Global Directories entry. */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requirePlatformSuperAdmin(req.headers);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { id } = await params;
  const body = bodySchema.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  if (body.data.hidden && !body.data.reason) return NextResponse.json({ error: "Please give a short reason" }, { status: 400 });
  const row = await db.directoryRecord.update({ where: { id }, data: { hidden: body.data.hidden, hiddenReason: body.data.hidden ? body.data.reason : null } }).catch(() => null);
  if (!row) return NextResponse.json({ error: "Entry not found" }, { status: 404 });
  return NextResponse.json({ ok: true, id: row.id, hidden: row.hidden });
}
