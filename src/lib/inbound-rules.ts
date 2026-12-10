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
 * part / unit texts carry a JU- reference. Anything else typed straight to the number is not a website lead.
 */
export function mentionsWebsite(text: string) {
  return /junk\s*yard\s*used\s*parts|junkyardusedparts\.com|\bJU-[0-9A-Z]{6}\b/i.test(text);
}
