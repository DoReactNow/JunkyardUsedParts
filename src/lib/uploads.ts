// Listing photos uploaded in /admin. Stored on disk under UPLOAD_DIR (a Docker volume in production)
// and served by src/app/uploads/[...path]/route.ts at /uploads/parts/<partId>/<file>.webp.
import { randomBytes } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

// turbopackIgnore: these are runtime paths, so the build must not trace (bundle) the files under them.
export const uploadDir = () => process.env.UPLOAD_DIR || path.join(/* turbopackIgnore: true */ process.cwd(), "uploads");
export const MAX_PHOTOS = 12;
export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;

const SAFE = /^[A-Za-z0-9_.-]+$/;

/** Turns a phone photo into a web-sized WebP (upright, at most 1600px, no location data) and saves it. */
export async function savePartPhoto(partId: string, input: Buffer) {
  if (!SAFE.test(partId)) throw new Error("bad id");
  const out = await sharp(input, { failOn: "error" })
    .rotate() // apply the phone's orientation flag before metadata is dropped
    .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer();
  const dir = path.join(/* turbopackIgnore: true */ uploadDir(), "parts", partId);
  await mkdir(dir, { recursive: true });
  const file = `${Date.now().toString(36)}-${randomBytes(4).toString("hex")}.webp`;
  await writeFile(path.join(/* turbopackIgnore: true */ dir, file), out);
  return `/uploads/parts/${partId}/${file}`;
}

/** File on disk for a /uploads URL, or null when the URL isn't one of ours. */
export function uploadPath(url: string) {
  const parts = url.replace(/^\/uploads\//, "").split("/");
  if (!url.startsWith("/uploads/") || parts.some((p) => !SAFE.test(p) || p === ".." || p === ".")) return null;
  return path.join(/* turbopackIgnore: true */ uploadDir(), ...parts);
}

export async function deleteUpload(url: string) {
  const file = uploadPath(url);
  if (file) await rm(file, { force: true });
}
