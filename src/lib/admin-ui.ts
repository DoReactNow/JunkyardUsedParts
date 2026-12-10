// Lead status colours for the admin (Junkyard Used Parts tokens).
export const STATUS_STYLE: Record<string, string> = {
  new: "bg-gold/25 text-gold-dark",
  contacted: "bg-sky-100 text-sky-800",
  quoted: "bg-indigo-100 text-indigo-800",
  won: "bg-ok/15 text-ok",
  lost: "bg-sand text-steel",
};
// Solid colour for pipeline bars.
export const STATUS_BAR: Record<string, string> = {
  new: "bg-gold",
  contacted: "bg-sky-600",
  quoted: "bg-indigo-600",
  won: "bg-ok",
  lost: "bg-steel/50",
};

export const usd = (cents: number) => `$${Math.round(cents / 100).toLocaleString("en-US")}`;
