// Makes the 480 px and 800 px WebP copies of each stock photo in public/img/catalog that listing cards use
// (see stockSrcSet in src/lib/photos.ts). Run after adding or replacing a catalog photo:
//   node scripts/catalog-webp.mjs
import { readdirSync, writeFileSync } from "node:fs";
import sharp from "sharp";

const DIR = "public/img/catalog";
const WIDTHS = [480, 800];

let made = 0;
for (const f of readdirSync(DIR).filter((x) => x.endsWith(".jpg"))) {
  for (const w of WIDTHS) {
    const out = `${DIR}/${f.replace(/\.jpg$/, `-${w}.webp`)}`;
    writeFileSync(out, await sharp(`${DIR}/${f}`).resize(w).webp({ quality: 72 }).toBuffer());
    made++;
  }
}
console.log(`${made} WebP files written to ${DIR}`);
