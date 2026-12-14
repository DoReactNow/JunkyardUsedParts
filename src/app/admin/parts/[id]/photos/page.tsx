import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { partUrl, priceOr } from "@/lib/inventory";
import { MAX_PHOTOS } from "@/lib/uploads";
import { AdminNav } from "../../../admin-nav";
import { PhotoManager } from "./photo-manager";

export const dynamic = "force-dynamic";
export const metadata = { title: "Listing photos", robots: { index: false } };

export default async function PartPhotos({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const part = await db.part.findUnique({ where: { id: (await params).id } });
  if (!part) notFound();

  return (
    <div className="min-h-screen bg-paper">
      <AdminNav active="parts" />
      <div className="mx-auto max-w-4xl px-4 py-6">
        <Link href="/admin/parts" className="text-sm text-steel hover:text-ink">← Inventory</Link>
        <h1 className="font-display mt-2 text-2xl uppercase leading-tight">
          {part.year} {part.make} {part.model} {part.partType}
        </h1>
        <p className="text-sm text-steel">
          {part.spec} · {part.mileage?.toLocaleString() ?? "?"} mi · {priceOr(part.price, "No price set")} · <span className="font-mono">{part.stockNo || part.slug}</span> ·{" "}
          <Link href={partUrl(part)} target="_blank" className="underline">View listing</Link>
        </p>
        <p className="mt-4 rounded-lg border border-line bg-white p-3 text-sm">
          {part.photos.length
            ? "This listing shows these photos instead of the example photos. The first photo is the main one."
            : "No photos yet, so this listing shows example photos. Add photos of this exact unit to replace them."}
        </p>
        <PhotoManager id={part.id} photos={part.photos} max={MAX_PHOTOS} />
      </div>
    </div>
  );
}
