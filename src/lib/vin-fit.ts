// Does a listing fit a vehicle? Pure rules (no database), used by findMatches() in inventory.ts.
// Anything that clearly contradicts the VIN (engine size, VIN digit, drivetrain, automatic/manual) rules the
// listing out; details the listing or the VIN doesn't state are left open, and staff still confirm every order.
import { normalizeModel } from "./models";
import { vinMark } from "./spec-sheet";

export type FitVehicle = {
  make: string;
  model: string;
  vin?: string;
  series?: string;
  trim?: string;
  displacementL?: string;
  drive?: string;
  transmission?: string;
};
export type FitListing = { make: string; model: string; spec: string; partType: string };
export type Fit = { exact: boolean; score: number; reasons: string[] };

/** One key per model however it's spelled: "Truck-Silverado 1500 (1999 Up)" → "silverado1500", "C-Class" → "c", "Mazda3" → "3". */
export function modelKey(make: string, model: string) {
  const s = normalizeModel(make, model.replace(/\([^)]*\)/g, " ").trim())
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/^(truck|van)\s+/, "")
    .replace(/[\s-]+(class|series)$/, "");
  const key = s.replace(/[^a-z0-9]/g, "");
  const brand = make.toLowerCase().replace(/[^a-z0-9]/g, "");
  const bare = key.startsWith(brand) && key.length > brand.length ? key.slice(brand.length) : key;
  return /^(ram|dodge)$/.test(brand) ? bare.replace(/^ram(?=.)/, "") : bare;
}

/** "is" starts "is250" and "corolla" starts "corollaim", but "c30" isn't "c300" and "gl" isn't "glk". */
function startsModel(short: string, long: string) {
  if (!short || !long.startsWith(short) || short === long) return false;
  const next = long[short.length];
  if (/\d/.test(short.at(-1)!) && /\d/.test(next)) return false;
  return short.length >= 3 || (/\d/.test(next) && /[a-z]/.test(short.at(-1)!));
}

const AWD = /\b(?:AWD|4WD|4x4)\b|all.?wheel|4.?wheel/i;
const TWO_WD = /\b(?:FWD|RWD|2WD|4x2)\b|front.?wheel|rear.?wheel/i;
const driveOf = (s: string) => (AWD.test(s) ? (TWO_WD.test(s) ? null : "awd") : TWO_WD.test(s) ? "2wd" : null);

const gearboxOf = (s: string) => {
  const auto = /\bAT\b|\bCVT\b|automatic|automated|dual.?clutch|continuously/i.test(s);
  const manual = !/automated/i.test(s) && /\bMT\b|\bmanual\b/i.test(s);
  return auto === manual ? null : auto ? "auto" : "manual";
};

/** How well a listing fits (higher is better), or null when it doesn't. The year is matched by the caller. */
export function fitOf(v: FitVehicle, p: FitListing): Fit | null {
  const key = modelKey(p.make, p.model);
  const want = modelKey(v.make, v.model);
  let exact = true;
  if (want) {
    // VINs often split the name: "Silverado" + series "1500", "IS" + trim "250", "C-Class" + trim "C300".
    const numbered = [v.series, v.trim].filter((s): s is string => Boolean(s && /\d/.test(s)));
    const names = new Set([want, ...numbered.flatMap((s) => [modelKey(v.make, s), modelKey(v.make, `${v.model} ${s}`)])]);
    const digits = v.trim?.match(/^(\d{3})[A-Z]{0,2}$/i)?.[1]; // "250C" on an IS → "is250"
    if (digits) names.add(modelKey(v.make, `${v.model} ${digits}`));
    exact = names.has(key);
    if (!exact && !startsModel(want, key) && !startsModel(key, want)) return null;
  }
  let score = exact ? 60 : 50;
  const reasons = ["year, make and model match"];

  // Mercedes listings name the version in the spec ("204 Type, AT, C350"): a C300 doesn't take a C350's part.
  const badge = /^mercedes/i.test(v.make) ? v.trim?.toUpperCase().match(/^([A-Z]{1,3})(\d{2,3})\b/) : null;
  if (badge) {
    const named = [...p.spec.toUpperCase().matchAll(/\b([A-Z]{1,3})(\d{2,3})\b/g)].filter((m) => m[1] === badge[1]).map((m) => m[2]);
    if (named.length && !named.includes(badge[2])) return null;
    if (named.length) {
      score += 15;
      reasons.push(`listed for the ${badge[0]}`);
    }
  }

  const sizes = [...p.spec.matchAll(/(\d{1,2}\.\d)\s*L\b/gi)].map((m) => Number(m[1]));
  const size = Number(v.displacementL) || 0;
  if (size && sizes.length) {
    if (!sizes.includes(size)) return null;
    score += 20;
    reasons.push(`${size.toFixed(1)}L engine size matches`);
  }

  const mark = v.vin?.length === 17 ? vinMark(p.spec) : null;
  if (mark) {
    if (mark.positions.some((pos, i) => v.vin![pos - 1] !== mark.code[i])) return null;
    score += 15;
    reasons.push(`VIN digit ${mark.positions.join(" and ")} is ${mark.code}, as the listing needs`);
  }

  const [vd, pd] = [driveOf(v.drive ?? ""), driveOf(p.spec)];
  if (vd && pd) {
    if (vd !== pd) return null;
    score += 10;
    reasons.push(vd === "awd" ? "AWD/4x4 matches" : "2WD matches");
  }

  if (p.partType === "Transmission") {
    const [vg, pg] = [gearboxOf(v.transmission ?? ""), gearboxOf(p.spec)];
    if (vg && pg) {
      if (vg !== pg) return null;
      score += 10;
      reasons.push(vg === "auto" ? "automatic matches" : "manual matches");
    }
  }
  return { exact, score, reasons };
}
