import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

const COOKIE = "ju_admin";
const MAX_AGE = 60 * 60 * 24 * 14; // 14 days

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s === "change-me-too") {
    if (process.env.NODE_ENV === "production") throw new Error("SESSION_SECRET must be set in production");
    return "dev-only-secret";
  }
  return s;
}

function sign(value: string) {
  return createHmac("sha256", secret()).update(value).digest("hex");
}

export function checkPassword(input: string) {
  const expected = process.env.ADMIN_PASSWORD || "";
  if (!expected || (process.env.NODE_ENV === "production" && expected === "change-me")) return false;
  const a = Buffer.from(sign(input));
  const b = Buffer.from(sign(expected));
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Signs staff in. The cookie is "expiry.name.signature" (name base64url, empty without STAFF_NAMES).
 * Cookies from before staff names ("expiry.signature") stay valid until they expire.
 */
export async function startSession(name?: string | null) {
  const exp = String(Date.now() + MAX_AGE * 1000);
  const who = Buffer.from((name || "").slice(0, 60)).toString("base64url");
  (await cookies()).set(COOKIE, `${exp}.${who}.${sign(`${exp}.${who}`)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}

type Session = { name: string | null };

function readSession(raw: string | undefined): Session | null {
  if (!raw) return null;
  const parts = raw.split(".");
  const [exp] = parts;
  if (!exp || Number(exp) < Date.now()) return null;
  const signed = parts.length === 3 ? `${parts[0]}.${parts[1]}` : parts.length === 2 ? exp : null;
  const sig = parts.at(-1);
  if (!signed || !sig) return null;
  const a = Buffer.from(sig);
  const b = Buffer.from(sign(signed));
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  const name = parts.length === 3 ? Buffer.from(parts[1], "base64url").toString() : "";
  return { name: name || null };
}

/** The signed-in session, or null. */
export async function getSession() {
  return readSession((await cookies()).get(COOKIE)?.value);
}

export async function isAdmin() {
  return Boolean(await getSession());
}

/** Redirects to the login page unless signed in. Returns the staff name (null without STAFF_NAMES). */
export async function requireAdmin(): Promise<string | null> {
  const s = await getSession();
  if (!s) redirect("/admin/login");
  return s.name;
}
