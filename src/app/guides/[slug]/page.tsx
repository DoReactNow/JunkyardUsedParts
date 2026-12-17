import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHero, PageShell } from "@/components/site-chrome";
import { BUSINESS, TEL_HREF, siteUrl, smsWithBody } from "@/lib/business";
import { GUIDES, guideDates } from "@/lib/guides";
import { ChatIcon, PhoneIcon } from "@/components/icons";

type P = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return GUIDES.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({ params }: P) {
  const { slug } = await params;
  const g = GUIDES.find((x) => x.slug === slug);
  return g ? { title: g.seoTitle, description: g.description, alternates: { canonical: `/guides/${g.slug}` } } : {};
}

export default async function Page({ params }: P) {
  const { slug } = await params;
  const g = GUIDES.find((x) => x.slug === slug);
  if (!g) notFound();
  const others = GUIDES.filter((x) => x.slug !== g.slug);
  const base = siteUrl();
  const dates = guideDates(g);
  const updatedLabel = new Date(`${dates.updated}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: g.title,
      description: g.description,
      url: `${base}/guides/${g.slug}`,
      mainEntityOfPage: `${base}/guides/${g.slug}`,
      datePublished: dates.published,
      dateModified: dates.updated,
      image: `${base}/brand/og.png`,
      author: { "@type": "Organization", "@id": `${base}/#business`, name: BUSINESS.name, url: base },
      publisher: { "@id": `${base}/#business` },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: `${base}/` },
        { "@type": "ListItem", position: 2, name: "Guides", item: `${base}/guides` },
        { "@type": "ListItem", position: 3, name: g.title, item: `${base}/guides/${g.slug}` },
      ],
    },
    ...(g.faq?.length
      ? [{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: g.faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
        }]
      : []),
  ];
  return (
    <PageShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <PageHero
        crumbs={[{ name: "Home", href: "/" }, { name: "Guides", href: "/guides" }, { name: g.title, href: `/guides/${g.slug}` }]}
        eyebrow={`${g.eyebrow} · By ${BUSINESS.name} · ${g.minutes} min read · Updated ${updatedLabel}`}
        title={g.title}
      >
        {g.description}
      </PageHero>
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 md:px-6 lg:grid-cols-[1fr_320px]">
        <article className="prose-jg card min-w-0 rounded-[28px] px-6 py-10 sm:px-12 sm:py-12">
          {g.body}
          {g.faq?.length ? (
            <>
              <h2>Common questions</h2>
              {g.faq.map(([q, a]) => (
                <div key={q}>
                  <h3>{q}</h3>
                  <p>{a}</p>
                </div>
              ))}
            </>
          ) : null}
          {g.sources?.length ? (
            <>
              <h2>Sources</h2>
              <ul>
                {g.sources.map((src) => (
                  <li key={src.href}>
                    <a href={src.href} rel="noopener" target="_blank">{src.label}</a>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </article>
        <aside className="space-y-5 lg:sticky lg:top-32 lg:self-start">
          <div className="rounded-[22px] bg-ink p-6 text-white">
            <div className="font-serif text-[1.7rem] leading-none">Need the right part?</div>
            <p className="mt-2 text-sm leading-relaxed text-white/60">Text your VIN and a specialist will match it for you. {BUSINESS.contactHours}.</p>
            <a href={smsWithBody("Hi, I need a part. My VIN is: ")} className="btn-gold mt-5 w-full text-sm"><ChatIcon /> Text your VIN</a>
            <a href={TEL_HREF} className="btn-outline-light mt-2 w-full text-sm"><PhoneIcon /> Call {BUSINESS.phoneDisplay}</a>
          </div>
          <div className="card p-6">
            <div className="eyebrow">More guides</div>
            <ul className="mt-3 space-y-3">
              {others.map((o) => (
                <li key={o.slug}>
                  <Link href={`/guides/${o.slug}`} className="font-semibold leading-snug hover:text-gold-dark">{o.title}</Link>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </PageShell>
  );
}
