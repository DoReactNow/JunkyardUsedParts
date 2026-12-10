import { readFile } from "node:fs/promises";
import { uploadPath } from "@/lib/uploads";

/** Serves uploaded listing photos. Each file name is unique, so it can be cached for a year. */
export async function GET(_: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const file = uploadPath(`/uploads/${(await params).path.join("/")}`);
  if (!file || !file.endsWith(".webp")) return new Response("Not found", { status: 404 });
  try {
    const body = await readFile(file);
    return new Response(body, { headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=31536000, immutable" } });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
