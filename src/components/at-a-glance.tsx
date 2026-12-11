import type { PageStats } from "@/lib/catalog";
import { money } from "@/lib/inventory";

const miles = (n: number) => `${Math.round(n / 1000).toLocaleString("en-US")}K`;
const range = ([a, b]: [number, number], fmt: (n: number) => string) => (a === b ? fmt(a) : `${fmt(a)} to ${fmt(b)}`);

/**
 * "At a glance" for a catalog or collection page, written from what that page actually lists (how many listings,
 * which years, the price and mileage spread, and the most common configurations or makes), so no two pages say
 * the same thing. `what` names the listings in a sentence: "used 2010 Toyota Camry engines".
 */
export function AtAGlance({
  heading,
  what,
  s,
  rowsTitle,
  rows,
}: {
  heading: string;
  what: string;
  s: PageStats;
  rowsTitle?: string;
  rows?: { label: string; count: number }[];
}) {
  if (!s.count) return null;
  const facts: string[] = [];
  const listings = s.count === 1 ? "1 listing" : `${s.count.toLocaleString("en-US")} listings`;
  facts.push(`We have ${listings} for ${what}${s.years && s.years[0] !== s.years[1] ? `, covering the ${s.years[0]}–${s.years[1]} model years` : ""}.`);
  if (s.price) {
    facts.push(
      s.priced === s.count
        ? `Every one has an upfront price: ${range(s.price, money)}.`
        : `${s.priced.toLocaleString("en-US")} have an upfront price (${range(s.price, money)}); for the other ${(s.count - s.priced).toLocaleString("en-US")} we quote by text.`,
    );
  } else {
    facts.push("These are priced by text: send your VIN and we reply with a delivered price.");
  }
  if (s.miles && s.miles[0] !== s.miles[1]) {
    facts.push(`Donor mileage runs from ${miles(s.miles[0])} to ${miles(s.miles[1])} miles, so you can trade price against miles.`);
  } else if (s.miles) {
    facts.push(`Donor mileage is about ${miles(s.miles[0])} miles.`);
  }
  return (
    <section className="mt-10 rounded-2xl border border-line bg-white p-6 shadow-card">
      <h2 className="font-serif text-[1.7rem] leading-none">{heading}</h2>
      <p className="mt-3 max-w-3xl text-[15px] leading-relaxed text-ink/80">{facts.join(" ")}</p>
      {rows && rows.length > 1 && (
        <>
          <h3 className="mt-5 text-sm font-semibold uppercase tracking-wider text-steel">{rowsTitle}</h3>
          <ul className="mt-2 grid gap-1.5 text-sm sm:grid-cols-2">
            {rows.map((x) => (
              <li key={x.label} className="flex justify-between gap-3 rounded-lg bg-paper px-3 py-2">
                <span className="min-w-0 truncate">{x.label}</span>
                <span className="shrink-0 font-semibold tabular-nums">{x.count.toLocaleString("en-US")}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

export const cleanSpec = (s: string) => s.replace(/[()]/g, "").replace(/\s*,\s*/g, ", ").replace(/\s+/g, " ").trim();
