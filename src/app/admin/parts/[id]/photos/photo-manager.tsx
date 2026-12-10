"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { deletePartPhoto, makeMainPhoto } from "../../../actions";

/**
 * Shrinks a photo in the browser before upload (phone photos are 3–8 MB; 2000px JPEG is plenty and
 * uploads fast on mobile data). Safari also turns iPhone HEIC photos into JPEG this way.
 * Falls back to the original file if the browser can't decode it.
 */
async function shrink(file: File): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close();
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.9));
    return blob ?? file;
  } catch {
    return file;
  }
}

export function PhotoManager({ id, photos, max }: { id: string; photos: string[]; max: number }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [pending, start] = useTransition();
  const room = max - photos.length;

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    const list = [...files].slice(0, room);
    setBusy(true);
    setErrors([]);
    const failed: string[] = [];
    for (const [i, f] of list.entries()) {
      setStatus(`Uploading photo ${i + 1} of ${list.length}…`);
      const body = new FormData();
      body.append("photo", await shrink(f), f.name.replace(/\.\w+$/, ".jpg"));
      try {
        const res = await fetch(`/api/admin/parts/${id}/photos`, { method: "POST", body });
        if (!res.ok) failed.push(`${f.name}: ${(await res.json().catch(() => null))?.error ?? `upload failed (${res.status})`}`);
      } catch {
        failed.push(`${f.name}: no connection, try again`);
      }
    }
    const done = list.length - failed.length;
    setStatus(`${done} photo${done === 1 ? "" : "s"} added.${files.length > list.length ? ` ${files.length - list.length} skipped (limit ${max}).` : ""}`);
    setErrors(failed);
    setBusy(false);
    if (input.current) input.current.value = "";
    router.refresh();
  }

  return (
    <div className="mt-4">
      <label className={`btn-gold w-full cursor-pointer justify-center sm:w-auto ${busy || room <= 0 ? "pointer-events-none opacity-60" : ""}`}>
        {busy ? "Uploading…" : room > 0 ? "Add photos" : `Limit of ${max} photos reached`}
        <input
          ref={input}
          type="file"
          accept="image/*"
          multiple
          className="sr-only"
          disabled={busy || room <= 0}
          onChange={(e) => upload(e.target.files)}
        />
      </label>
      <p className="mt-1.5 text-xs text-steel">On a phone you can take photos with the camera or pick them from your library. Up to {max} per listing.</p>
      {status && <p className="mt-2 text-sm" aria-live="polite">{status}</p>}
      {errors.map((e) => <p key={e} className="text-xs text-bad">{e}</p>)}

      {photos.length > 0 && (
        <ul className={`mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 ${pending ? "opacity-60" : ""}`}>
          {photos.map((url, i) => (
            <li key={url} className="overflow-hidden rounded-lg border border-line bg-white">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={url} alt={`Photo ${i + 1}`} className="aspect-[4/3] w-full object-cover" />
              <div className="flex items-center justify-between gap-2 p-2 text-xs">
                {i === 0 ? (
                  <span className="font-semibold text-gold-dark">Main photo</span>
                ) : (
                  <button type="button" className="text-steel hover:text-ink" onClick={() => start(async () => { await makeMainPhoto(id, url); router.refresh(); })}>
                    Make main
                  </button>
                )}
                <button
                  type="button"
                  className="text-bad hover:underline"
                  onClick={() => confirm("Delete this photo?") && start(async () => { await deletePartPhoto(id, url); router.refresh(); })}
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
