import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { isAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { partUrl } from "@/lib/inventory";
import { MAX_PHOTOS, MAX_UPLOAD_BYTES, deleteUpload, savePartPhoto } from "@/lib/uploads";

/** Adds one photo to a listing (the admin page sends a phone's photos one at a time). */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  const { id } = await params;
  const part = await db.part.findUnique({ where: { id }, select: { id: true, slug: true, photos: true } });
  if (!part) return NextResponse.json({ error: "Listing not found." }, { status: 404 });
  if (part.photos.length >= MAX_PHOTOS) return NextResponse.json({ error: `A listing can have up to ${MAX_PHOTOS} photos.` }, { status: 400 });

  const file = (await req.formData()).get("photo");
  if (!(file instanceof File) || !file.size) return NextResponse.json({ error: "No photo received." }, { status: 400 });
  if (file.size > MAX_UPLOAD_BYTES) return NextResponse.json({ error: "That photo is over 20 MB." }, { status: 400 });

  let url: string;
  try {
    url = await savePartPhoto(part.id, Buffer.from(await file.arrayBuffer()));
  } catch {
    return NextResponse.json({ error: "That file couldn't be read as a photo." }, { status: 400 });
  }
  // Append atomically, so photos uploaded back to back are all kept.
  const updated = await db.$executeRaw`UPDATE "Part" SET photos = array_append(photos, ${url}), "updatedAt" = NOW() WHERE id = ${part.id} AND cardinality(photos) < ${MAX_PHOTOS}`;
  if (!updated) {
    await deleteUpload(url);
    return NextResponse.json({ error: `A listing can have up to ${MAX_PHOTOS} photos.` }, { status: 400 });
  }
  revalidatePath(partUrl(part));
  return NextResponse.json({ url });
}
