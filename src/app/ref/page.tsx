import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHero, PageShell } from "@/components/site-chrome";
import { RefSearch } from "@/components/ref-search";
import { ChatIcon } from "@/components/icons";
import { BUSINESS, smsWithBody } from "@/lib/business";
import { findRef, normalizeRef } from "@/lib/refs";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Find a part by reference number", robots: { index: false, follow: true } };

/** /ref?q=JU-1A2B3C → the page that shows that reference number. */
export default async function RefPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? "").slice(0, 120);
  const found = q.trim() ? await findRef(q) : null;
  if (found) redirect(found.path);
  const ref = normalizeRef(q);

  return (
    <PageShell>
      <PageHero crumbs={[{ name: "Home", href: "/" }, { name: "Reference lookup", href: "/ref" }]} eyebrow="Reference lookup" title={<>Find a part by <span className="text-gold-grad">reference number</span></>}>
        Every part page shows a reference number, like JU-1A2B3C. Enter it to open that part again.
      </PageHero>
      <div className="mx-auto max-w-2xl px-4 py-14 md:px-6">
        <div className="card p-6 sm:p-8">
          <RefSearch defaultValue={q} />
          {q.trim() && (
            <div className="mt-5 rounded-xl bg-gold/15 p-4 text-sm" aria-live="polite">
              <p>
                We couldn&apos;t find reference <b className="font-mono">{ref}</b>. Check it against the part page, or text it to us and a
                specialist will look it up.
              </p>
              <a href={smsWithBody(`Hi, I'm looking for reference ${ref}. `)} className="btn-gold mt-4 text-sm">
                <ChatIcon /> Text {BUSINESS.smsDisplay}
              </a>
            </div>
          )}
        </div>
      </div>
    </PageShell>
  );
}
