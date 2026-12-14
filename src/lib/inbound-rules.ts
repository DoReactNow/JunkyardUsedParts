// Rules for turning a customer's text into a lead (pure: no database, so tests can load it).

export const OPEN_LEAD_STATUSES = ["new", "contacted", "quoted"];
export const WON_QUIET_DAYS = 7;

type LeadState = { status: string; closedAt: Date | null; updatedAt: Date };

/**
 * Does a text from this conversation need a new lead? No when it already has an open lead (the text belongs to
 * that lead) or a lead was won in the last 7 days (post-sale chatter). Otherwise yes — first contact by text, or an
 * old lost/won customer coming back.
 */
export function needsInboundLead(leads: LeadState[], now = Date.now()) {
  if (leads.some((l) => OPEN_LEAD_STATUSES.includes(l.status))) return false;
  const wonSince = now - WON_QUIET_DAYS * 86400_000;
  if (leads.some((l) => l.status === "won" && (l.closedAt ?? l.updatedAt).getTime() > wonSince)) return false;
  return true;
}

/**
 * Was this text sent from the website? Website text links start with "Hi Junkyard Used Parts, " (src/lib/business.ts), and
 * listing texts carry a Stock No. (JU-…). A customer may also type the Stock No. by hand ("JU 1a2b3c"), which counts too.
 * Anything else typed straight to the number is not a website lead.
 */
export function mentionsWebsite(text: string) {
  return /junk\s*yard\s*used\s*parts|junkyardusedparts\.com|\bJU-[0-9A-Z]{6}\b/i.test(text) || stockNosIn(text).length > 0;
}

/**
 * Every Stock No. in a piece of text ("Stock No. JU-9CFE97", "ju 9cfe97"), written "JU-9CFE97", in order.
 * Stock numbers are hex; lead refs always contain a letter G-Z and order numbers are 5 digits, so neither matches.
 * Without the hyphen it must contain a digit, so ordinary words aren't picked up.
 */
export function stockNosIn(text: string) {
  const out: string[] = [];
  for (const m of text.matchAll(/\bJU(?:-|[\s-]{0,2}(?=[A-F]*\d))([0-9A-F]{6})(?:-[0-9])?\b/gi)) {
    const no = `JU-${m[1].toUpperCase()}`;
    if (!out.includes(no)) out.push(no);
  }
  return out;
}
