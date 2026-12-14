// Product feed for Google Merchant Center (free listings in Google Shopping): /merchant-feed.xml
// Add this URL in Merchant Center → Products → Add products → From a file → Scheduled fetch (daily).
//
// Google needs a photo of the actual item, so by default only listings with their own photos
// (uploaded in /admin or imported) are included. /merchant-feed.xml?photos=example also includes
// listings that only have example photos of the same part (labelled "example photo" on the site).
// Shipping, the return policy and tax are set in the Merchant Center account, not here.
import type { Part } from "@prisma/client";
import { partImages } from "@/components/part-card";
import { BUSINESS, siteUrl } from "@/lib/business";
import { db } from "@/lib/db";
import { partUrl, warrantyAdj } from "@/lib/inventory";
import { normalizeModel } from "@/lib/models";

export const dynamic = "force-dynamic";

const BATCH = 1000;

const CATEGORY: Record<string, string> = {
  Engine: "Vehicles & Parts > Vehicle Parts & Accessories > Motor Vehicle Parts > Motor Vehicle Engine Parts",
  Transmission: "Vehicles & Parts > Vehicle Parts & Accessories > Motor Vehicle Parts > Motor Vehicle Transmission & Drivetrain Parts",
};

const esc = (s: string) =>
  s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const abs = (u: string, base: string) => (u.startsWith("http") ? u : `${base}${u}`);

export async function GET(req: Request) {
  const withExamples = new URL(req.url).searchParams.get("photos") === "example";
  const base = siteUrl();
  const where = { status: "available", price: { gt: 0 }, ...(withExamples ? {} : { OR: [{ imageUrl: { not: null } }, { photos: { isEmpty: false } }] }) };

  const itemsOf = (parts: Part[]) => {
  const items: string[] = [];
  for (const p of parts) {
    const img = partImages(p);
    if (img.kind === "illustration" || (img.kind === "example" && !withExamples)) continue;
    const model = normalizeModel(p.make, p.model);
    const name = `${p.year} ${p.make} ${model} Used ${p.partType}`;
    const miles = p.mileage ? `${p.mileage.toLocaleString("en-US")} miles` : "";
    const title = [name, p.spec, miles].filter(Boolean).join(", ").slice(0, 150);
    const description = (
      p.description ||
      `Used OEM ${p.partType.toLowerCase()} for a ${p.year} ${p.make} ${model}${p.spec ? ` (${p.spec})` : ""}${miles ? `, ${miles}` : ""}. ` +
        `Matched to your VIN before it ships, with a ${warrantyAdj(p.warranty)} warranty and ${BUSINESS.replacementDays}-day replacement at our cost. ` +
        `Free freight delivery to repair shops in the lower 48 states.`
    ).slice(0, 5000);
    const [main, ...more] = img.files.map((f) => abs(f, base));
    items.push(`<item>
<g:id>${esc(p.stockNo || p.slug)}</g:id>
<g:title>${esc(title)}</g:title>
<g:description>${esc(description)}</g:description>
<g:link>${esc(`${base}${partUrl(p)}`)}</g:link>
<g:image_link>${esc(main)}</g:image_link>
${more.slice(0, 10).map((m) => `<g:additional_image_link>${esc(m)}</g:additional_image_link>`).join("\n")}
<g:availability>in_stock</g:availability>
<g:price>${p.price.toFixed(2)} USD</g:price>
<g:condition>used</g:condition>
<g:brand>${esc(p.make)}</g:brand>
<g:identifier_exists>no</g:identifier_exists>
${CATEGORY[p.partType] ? `<g:google_product_category>${esc(CATEGORY[p.partType])}</g:google_product_category>` : ""}
<g:product_type>${esc(`${p.partType}s > ${p.make} > ${model}`)}</g:product_type>
<g:custom_label_0>${esc(p.partType)}</g:custom_label_0>
<g:custom_label_1>${img.kind === "own" ? "own photos" : "example photos"}</g:custom_label_1>
</item>`);
  }
  return items.join("\n");
  };

  const head = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
<channel>
<title>${esc(BUSINESS.name)}</title>
<link>${base}</link>
<description>Used engines and transmissions from ${esc(BUSINESS.name)}</description>
`;

  // Streamed in batches: the whole catalog in memory at once is more than the container has.
  let cursor: string | undefined;
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start: (c) => c.enqueue(encoder.encode(head)),
    async pull(c) {
      const parts = await db.part.findMany({ where, orderBy: { id: "asc" }, take: BATCH, ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}) });
      const xml = itemsOf(parts);
      if (xml) c.enqueue(encoder.encode(`${xml}\n`));
      if (parts.length < BATCH) {
        c.enqueue(encoder.encode("</channel>\n</rss>\n"));
        return c.close();
      }
      cursor = parts[parts.length - 1].id;
      if (!xml) return this.pull!(c); // nothing to send from this batch: go straight to the next
    },
  });
  return new Response(body, { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
