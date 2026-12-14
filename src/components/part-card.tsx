import Link from "next/link";
import type { Part } from "@prisma/client";
import { money, partUrl, warrantyAdj, displacement } from "@/lib/inventory";
import { normalizeModel } from "@/lib/models";
import { isStockPhoto, pickPhotos, stockSrcSet } from "@/lib/photos";

type ImgPart = Pick<Part, "imageUrl" | "partType" | "make" | "model" | "spec"> & { photos?: string[] };

/** Photos for a listing: its uploaded photos, else its imported photo, else example photos of a similar unit, else an illustration. */
export function partImages(p: ImgPart): { files: string[]; kind: "own" | "example" | "illustration" } {
  const own = (p.photos ?? []).filter((f) => !isStockPhoto(f));
  if (own.length) return { files: own, kind: "own" };
  if (p.imageUrl) return { files: [p.imageUrl], kind: "own" };
  if (p.photos?.length) return { files: p.photos, kind: "example" };
  const match = pickPhotos(p);
  if (match.files.length) return { files: match.files, kind: "example" };
  if (p.partType === "Engine") return { files: ["/img/engine.svg"], kind: "illustration" };
  if (p.partType === "Transmission") return { files: ["/img/transmission.svg"], kind: "illustration" };
  return { files: ["/img/part.svg"], kind: "illustration" };
}

export const partImage = (p: ImgPart) => partImages(p).files[0];

/** Alt text that says what the photo is: the unit itself, an example of the same part, or a drawing. */
export function partImageAlt(p: ImgPart & Pick<Part, "year">) {
  const img = partImages(p);
  const what = `${p.year} ${p.make} ${normalizeModel(p.make, p.model)} ${p.partType.toLowerCase()}`;
  if (img.kind === "own") return `Used ${what}`;
  if (img.kind === "example") return `${what} (example photo)`;
  return `${p.partType} illustration`;
}

export function PartCard({ part }: { part: Part }) {
  const img = partImages(part);
  const units = Array.isArray(part.units) ? (part.units as { price: number | null; available?: boolean }[]).filter((u) => u?.price && u.available !== false).length : 0;
  return (
    <Link
      href={partUrl(part)}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-card transition duration-300 hover:-translate-y-1 hover:border-gold/50 hover:shadow-lift"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-ink-2">
        {stockSrcSet(img.files[0]) ? (
          <picture>
            <source type="image/webp" srcSet={stockSrcSet(img.files[0])!} sizes="(min-width: 1280px) 360px, (min-width: 640px) 50vw, 100vw" />
            <img src={img.files[0]} alt={partImageAlt(part)} width={1200} height={800} className="h-full w-full object-cover transition duration-700 group-hover:scale-105" loading="lazy" />
          </picture>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={img.files[0]} alt={partImageAlt(part)} width={1200} height={800} className="h-full w-full object-cover transition duration-700 group-hover:scale-105" loading="lazy" />
        )}
        <span className="absolute left-3 top-3 rounded-md bg-ink/85 px-2 py-1 text-[10.5px] font-bold uppercase tracking-wider text-white">Used {part.partType}</span>
        {units > 1 && (
          <span className="absolute bottom-3 left-3 flex items-center gap-1.5 rounded-full bg-white/95 px-2.5 py-1 text-[11.5px] font-bold text-ink">
            <span className="size-1.5 rounded-full bg-ok" /> {units} mileage options
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <h3 className="text-[16px] font-bold leading-snug">
          {part.year} {part.make} {normalizeModel(part.make, part.model)}
          {displacement(part.spec) && <span className="font-semibold text-steel"> · {displacement(part.spec)}</span>}
        </h3>
        {part.spec && <p className="mt-1 line-clamp-2 text-[13px] leading-snug text-steel">{part.spec}</p>}
        {part.stockNo && <p className="mb-3.5 mt-1.5 text-[12.5px] text-steel">Stock No. <b className="font-semibold text-ink">{part.stockNo}</b></p>}
        <div className="mt-auto flex items-end justify-between gap-3 border-t border-line pt-3.5 mt-4">
          <div>
            {part.price > 0 ? (
              <>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-steel">{units > 1 ? "From" : "Price"}</div>
                <div className="headline text-[26px] leading-none tabular-nums">{money(part.price)}</div>
              </>
            ) : (
              <div className="headline text-[20px] leading-none text-gold-dark">Call for price</div>
            )}
            <div className="mt-1 text-[12px] text-steel">
              {part.mileage ? `${part.mileage.toLocaleString()} mi · ` : ""}
              {warrantyAdj(part.warranty)} warranty
            </div>
          </div>
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-ink text-white transition duration-300 group-hover:bg-gold" aria-hidden>
            →
          </span>
        </div>
      </div>
    </Link>
  );
}
