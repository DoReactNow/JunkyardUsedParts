// Stock photos for listings, one per make and part type, in /public/img/catalog ("ford-engine.jpg").
// They show a typical unit, not the exact part for sale, so pages label them "Example photo"; the real
// unit is photographed for the customer's approval before it ships.
import { readdirSync } from "node:fs";
import { join } from "node:path";

const DIR = join(process.cwd(), "public", "img", "catalog");
const FILES: Set<string> = (() => {
  try {
    return new Set(readdirSync(DIR).filter((f) => f.endsWith(".jpg")));
  } catch {
    return new Set();
  }
})();

const MAKE_ALIASES: Record<string, string> = { chevy: "chevrolet", vw: "volkswagen", mercedes: "mercedes-benz", ram: "dodge" };
const canonMake = (m: string) => {
  const k = m.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return MAKE_ALIASES[k] || k;
};

export type PhotoMatch = { files: string[]; level: "make" | "generic" | "none" };

function photoPart(partType: string) {
  if (/engine/i.test(partType)) return "engine";
  if (/transmission/i.test(partType)) return "transmission";
  return null;
}

/** Stock photo for a listing: same make and part type, else a common make's photo of that part. */
export function pickPhotos(p: { make: string; model?: string; partType: string; spec?: string }): PhotoMatch {
  const part = photoPart(p.partType);
  if (!part) return { files: [], level: "none" };
  const own = `${canonMake(p.make)}-${part}.jpg`;
  if (FILES.has(own)) return { files: [`/img/catalog/${own}`], level: "make" };
  for (const mk of ["chevrolet", "ford", "toyota"]) {
    const f = `${mk}-${part}.jpg`;
    if (FILES.has(f)) return { files: [`/img/catalog/${f}`], level: "generic" };
  }
  return { files: [], level: "none" };
}

/** True for the shared stock photos (as opposed to photos of the actual unit uploaded in /admin). */
export const isStockPhoto = (src: string) => src.startsWith("/img/catalog/");

/**
 * Smaller WebP copies of a catalog photo (480 and 800 px wide, made by scripts/catalog-webp.mjs) for listing
 * cards, which show it at about 270–360 px. Null for any other image (uploaded photos), which keep their file.
 */
export function stockSrcSet(src: string) {
  if (!isStockPhoto(src) || !src.endsWith(".jpg")) return null;
  const base = src.slice(0, -4);
  return `${base}-480.webp 480w, ${base}-800.webp 800w`;
}

/** Kept for older call sites: stock photos are used as they are. */
export const cutout = (src: string) => src;
