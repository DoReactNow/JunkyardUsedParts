import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";

const Body = z.object({
  author: z.string().trim().min(2, "Please enter your name.").max(80, "Name is too long."),
  rating: z.number().int().min(1, "Please choose a rating.").max(5),
  body: z.string().trim().min(10, "Please write at least 10 characters.").max(1200, "Review is too long (1,200 characters max)."),
  website: z.string().optional().nullable(), // honeypot
});

const hits = new Map<string, number[]>();
function throttled(ip: string) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < 15 * 60_000);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > 5;
}

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  if (throttled(ip)) {
    return NextResponse.json({ error: "Too many submissions. Please try again later." }, { status: 429 });
  }

  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid review submission." }, { status: 400 });
  }

  const { author, rating, body, website } = parsed.data;
  if (website) return NextResponse.json({ ok: true });

  if (!db.review) {
    return NextResponse.json(
      { error: "Review storage is not ready yet. Please restart the server after migrating." },
      { status: 503 },
    );
  }

  const review = await db.review.create({
    data: {
      author,
      rating,
      body,
      badge: "Customer",
      status: "pending",
    },
    select: { id: true },
  });

  return NextResponse.json({ ok: true, id: review.id }, { status: 201 });
}
