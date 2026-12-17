import Link from "next/link";
import { PageHero, PageShell } from "@/components/site-chrome";
import { Reveal } from "@/components/reveal";
import { siteUrl } from "@/lib/business";
import { GUIDES } from "@/lib/guides";

export const metadata = {
  title: "Used Engine & Transmission Buying Guides",
  alternates: { canonical: "/guides" },
  description: "Practical guides from Junkyard Used Parts: installing a used engine or transmission and finding your engine code from your VIN.",
};

export default function Page() {
  const base = siteUrl();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: `${base}/` },
      { "@type": "ListItem", position: 2, name: "Guides", item: `${base}/guides` },
    ],
  };
  return (
    <PageShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <PageHero crumbs={[{ name: "Home", href: "/" }, { name: "Guides", href: "/guides" }]} eyebrow="Guides" title={<>Used engine &amp; transmission guides: <span className="text-gold-grad">know what you&apos;re buying.</span></>}>
        Practical advice for getting the right part and installing it so it lasts.
      </PageHero>
      <section className="mx-auto grid max-w-7xl gap-6 px-4 py-16 md:grid-cols-3 md:px-6">
        {GUIDES.map((g, i) => (
          <Reveal key={g.slug} delay={i * 90}>
            <Link href={`/guides/${g.slug}`} className="card group flex h-full flex-col rounded-[24px] p-7 transition hover:-translate-y-1 hover:shadow-lift">
              <div className="eyebrow">{g.eyebrow} · {g.minutes} min read</div>
              <h2 className="font-serif mt-4 text-[2rem] leading-[1.05]">{g.title}</h2>
              <p className="mt-3 text-[15px] leading-relaxed text-steel">{g.description}</p>
              <span className="mt-auto pt-6 text-[15px] font-semibold group-hover:text-gold-dark">Read the guide →</span>
            </Link>
          </Reveal>
        ))}
      </section>
    </PageShell>
  );
}
