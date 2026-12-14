// VIN decoding through the free NHTSA vPIC API (no key needed).
// https://vpic.nhtsa.dot.gov/api/

export type DecodedVehicle = {
  vin: string;
  year: number | null;
  make: string;
  model: string;
  trim: string;
  series: string; // "1500" on a Silverado
  displacementL: string; // "2.4"
  cylinders: string;
  fuel: string;
  drive: string;
  transmission: string;
  engineCode: string;
  summary: string; // "2012 Hyundai Sonata · 2.4L 4-cyl"
};

const VIN_RX = /^[A-HJ-NPR-Z0-9]{17}$/;

export function cleanVin(v: string | null | undefined) {
  return (v || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function isVin(v: string) {
  return VIN_RX.test(v);
}

/** Pulls the first VIN-looking token out of free text (e.g. an incoming SMS). */
export function findVinInText(text: string): string | null {
  const m = text.toUpperCase().match(/\b[A-HJ-NPR-Z0-9]{17}\b/);
  return m ? m[0] : null;
}

// A VIN-shaped token: 17 VIN characters with at least one letter and one digit (rules out plain words and numbers).
const VIN_TOKEN = /\b[A-HJ-NPR-Z0-9]{17}\b/gi;
const isVinToken = (t: string) => /\d/.test(t) && /[a-z]/i.test(t);

/**
 * Removes full VINs from listing text. The sales sheet's Specification column sometimes holds the donor or
 * customer vehicle's VIN, which must never reach a public title, spec or URL.
 */
export function stripVins(text: string) {
  if (!text) return text;
  let removed = false;
  let s = text.replace(VIN_TOKEN, (t) => (isVinToken(t) ? ((removed = true), "") : t));
  if (!removed) return text;
  s = s.replace(/[\s/,(]*\bVIN\s*[:#]?\s*$/i, ""); // the "VIN" label left behind ("(Pickup) / VIN")
  return s
    .replace(/(\s*\/\s*){2,}/g, " / ")
    .replace(/\(\s*\)/g, "")
    .replace(/\s+([,;)])/g, "$1")
    .replace(/[\s/,;:-]+$/, "")
    .replace(/^[\s/,;:-]+/, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/** Longest slug the importer makes (slugify cuts at 90), which can cut a VIN short at the end. */
const SLUG_MAX = 90;
const isPartialVinTail = (seg: string) =>
  seg.length >= 11 && seg.length < 17 && /^[a-hj-npr-z0-9]+$/.test(seg) && (seg.match(/\d/g) ?? []).length >= 3 && (seg.match(/[a-z]/g) ?? []).length >= 3;

/**
 * Drops VIN segments from a URL slug ("...-1g2zh57nx84216204-88000mi" → "...-88000mi"), including a VIN
 * cut short by the 90-character limit at the very end ("...-pickup-vin-1ft7w2bt1lee5" → "...-pickup").
 */
export function stripVinSlug(slug: string) {
  const segs = slug.split("-").filter((seg) => !(seg.length === 17 && /^[a-hj-npr-z0-9]+$/.test(seg) && isVinToken(seg)));
  if (slug.length >= SLUG_MAX && segs.length && isPartialVinTail(segs[segs.length - 1])) {
    segs.pop();
    if (segs[segs.length - 1] === "vin") segs.pop();
  }
  return segs.join("-");
}

const MAKE_FIX: Record<string, string> = {
  CHEVROLET: "Chevrolet",
  GMC: "GMC",
  BMW: "BMW",
  RAM: "Ram",
  MINI: "Mini",
  "MERCEDES-BENZ": "Mercedes-Benz",
};

export function titleMake(make: string) {
  const up = make.trim().toUpperCase();
  if (MAKE_FIX[up]) return MAKE_FIX[up];
  return up.toLowerCase().replace(/(^|[\s-])([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase());
}

export async function decodeVin(rawVin: string): Promise<DecodedVehicle | null> {
  const vin = cleanVin(rawVin);
  if (!isVin(vin)) return null;
  const res = await fetch(
    `https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValuesExtended/${vin}?format=json`,
    { headers: { Accept: "application/json" }, next: { revalidate: 60 * 60 * 24 * 30 } },
  );
  if (!res.ok) return null;
  const json = (await res.json()) as { Results?: Record<string, string>[] };
  const r = json.Results?.[0];
  if (!r || !r.Make) return null;

  const year = parseInt(r.ModelYear, 10) || null;
  const make = titleMake(r.Make);
  const disp = r.DisplacementL ? (Math.round(parseFloat(r.DisplacementL) * 10) / 10).toFixed(1) : "";
  const engineBits = [
    disp ? `${disp}L` : "",
    r.EngineCylinders ? `${r.EngineCylinders}-cyl` : "",
    /yes/i.test(r.Turbo || "") ? "turbo" : "",
    /diesel/i.test(r.FuelTypePrimary || "") ? "diesel" : "",
  ].filter(Boolean);

  return {
    vin,
    year,
    make,
    model: (r.Model || "").trim(),
    trim: (r.Trim || r.Series || "").trim(),
    series: (r.Series || "").trim(),
    displacementL: disp,
    cylinders: r.EngineCylinders || "",
    fuel: r.FuelTypePrimary || "",
    drive: r.DriveType || "",
    transmission: [r.TransmissionStyle, r.TransmissionSpeeds ? `${r.TransmissionSpeeds}-speed` : ""]
      .filter(Boolean)
      .join(" "),
    engineCode: r.EngineModel || "",
    summary: [[year, make, r.Model].filter(Boolean).join(" "), engineBits.join(" ")].filter(Boolean).join(" · "),
  };
}
