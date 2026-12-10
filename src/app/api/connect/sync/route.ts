import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { connectConfig, verifyConnectSignature } from "@/lib/connect";
import { LEAD_STATUSES } from "@/lib/leads";
import { statusSideEffects } from "@/lib/lead-status";

// Connect → site (contract v1, "lead.sync"): Connect wins on status, assignee and follow-up date, and
// its notes are added to the lead's activity once. Changes made here are NOT sent back to Connect.

const Body = z.object({
  event: z.literal("lead.sync"),
  occurredAt: z.string().optional(),
  lead: z.object({
    id: z.union([z.string().min(1), z.number()]).transform(String),
    status: z.enum(LEAD_STATUSES).optional(),
    assignedTo: z.string().max(200).nullable().optional(),
    followUpAt: z.iso.datetime({ offset: true }).nullable().optional(),
    connectUrl: z.string().nullable().optional(),
  }),
  notes: z
    .array(z.object({ id: z.union([z.string().min(1), z.number()]).transform(String), text: z.string(), by: z.string().nullable().optional(), at: z.string().nullable().optional() }))
    .max(200)
    .optional(),
});

export async function POST(req: Request) {
  const cfg = connectConfig();
  if (!cfg) return NextResponse.json({ error: "not enabled" }, { status: 404 });

  const raw = await req.text();
  const ok = verifyConnectSignature({
    secret: cfg.secret,
    timestamp: req.headers.get("x-connect-timestamp"),
    signature: req.headers.get("x-connect-signature"),
    body: raw,
  });
  if (!ok) return NextResponse.json({ error: "bad signature" }, { status: 401 });

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "invalid JSON" }, { status: 422 });
  }
  const parsed = Body.safeParse(json);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || "invalid body" }, { status: 422 });
  const { lead: inc, notes = [] } = parsed.data;

  try {
    const lead = await db.lead.findUnique({ where: { id: inc.id } });
    if (!lead) return NextResponse.json({ error: "unknown lead" }, { status: 404 });

    // Only this one lead changes (the admin "status" buttons update every lead of a conversation).
    const data: { status?: string; closedAt?: Date | null; assignedTo?: string | null; followUpAt?: Date | null } = {};
    const statusChanged = !!inc.status && inc.status !== lead.status;
    if (statusChanged) {
      data.status = inc.status;
      data.closedAt = inc.status === "won" || inc.status === "lost" ? new Date() : null;
    }
    if (inc.assignedTo !== undefined) {
      const assignedTo = inc.assignedTo?.trim().slice(0, 60) || null;
      if (assignedTo !== lead.assignedTo) data.assignedTo = assignedTo;
    }
    if (inc.followUpAt !== undefined) {
      const followUpAt = inc.followUpAt ? new Date(inc.followUpAt) : null;
      if ((followUpAt?.getTime() ?? null) !== (lead.followUpAt?.getTime() ?? null)) data.followUpAt = followUpAt;
    }
    if (Object.keys(data).length) await db.lead.update({ where: { id: lead.id }, data });
    // Same side effects as a staff status change: won/lost stops the follow-up texts, etc.
    if (statusChanged && lead.conversationId) await statusSideEffects(lead.conversationId, inc.status!);

    let added = 0;
    let leadNotes = lead.notes ?? "";
    for (const n of notes) {
      const text = n.text.trim().slice(0, 4000);
      if (!text) continue;
      const marker = `[connect:${n.id}]`;
      const body = `${n.by ? `${n.by.trim().slice(0, 80)} (Connect): ` : "Connect: "}${text}\n${marker}`;
      if (lead.conversationId) {
        const seen = await db.message.findFirst({ where: { conversationId: lead.conversationId, direction: "note", body: { contains: marker } }, select: { id: true } });
        if (seen) continue;
        await db.message.create({ data: { conversationId: lead.conversationId, direction: "note", author: "staff", kind: "note", body, status: "received" } });
      } else {
        // Checkout leads have no text conversation: keep the note on the lead itself.
        if (leadNotes.includes(marker)) continue;
        leadNotes = leadNotes ? `${leadNotes}\n\n${body}` : body;
      }
      added++;
    }
    if (!lead.conversationId && leadNotes !== (lead.notes ?? "")) await db.lead.update({ where: { id: lead.id }, data: { notes: leadNotes } });

    console.log(`[connect] sync applied to lead ${lead.id}: ${Object.keys(data).join(", ") || "no field changes"}, ${added} note(s) added`);
    try {
      revalidatePath("/admin", "layout");
    } catch {
      // admin pages refresh on their own every 10 s; the sync itself is done
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("[connect] sync failed", e);
    return NextResponse.json({ error: "server error" }, { status: 500 });
  }
}
