import Link from "next/link";
import { ADDRESS_LINE, BUSINESS, SMS_HREF, TEL_HREF, smsForStock, smsWithBody } from "@/lib/business";
import { ChatIcon, MailIcon, PhoneIcon, PinIcon, ShieldIcon, TruckIcon } from "./icons";
import { OpenStatus } from "./open-status";
import { HeaderSearch } from "./header-search";

/** Piston-badge logo. `light` = on a dark background. */
export function Logo({ light = false, compact = false }: { light?: boolean; compact?: boolean }) {
  return (
    <Link href="/" className="flex min-w-0 shrink-0 items-center" aria-label={`${BUSINESS.name} home`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={compact ? "/brand/mark.svg?v=b" : light ? "/brand/logo-light.svg?v=b" : "/brand/logo.svg?v=b"}
        alt={BUSINESS.name}
        width={compact ? 44 : 190}
        height={compact ? 44 : 51}
        className={compact ? "h-11 w-11" : "h-[42px] w-auto sm:h-[48px]"}
      />
    </Link>
  );
}

type NavItem = { href: string; label: string; children?: { href: string; label: string; note?: string }[] };

export const NAV: NavItem[] = [
  { href: "/", label: "Home" },
  {
    href: "/used-engines",
    label: "Engines",
    children: [
      { href: "/used-engines", label: "Used engines", note: "Shop by make, model & year" },
      { href: "/used-engines/code", label: "Shop by engine code", note: "HEMI, EcoBoost, Vortec, Duramax…" },
      { href: "/collections", label: "All collections" },
    ],
  },
  {
    href: "/used-transmissions",
    label: "Transmissions",
    children: [
      { href: "/used-transmissions", label: "Used transmissions", note: "Automatic, manual & CVT" },
      { href: "/used-transmissions/code", label: "Shop by transmission code", note: "4L60E, 6L80, 10R80, 68RFE…" },
      { href: "/collections", label: "All collections" },
    ],
  },
  { href: "/our-process", label: "How It Works" },
  {
    href: "/warranty",
    label: "Warranty",
    children: [
      { href: "/warranty", label: "Warranty terms" },
      { href: "/shipping-returns", label: "Shipping & returns" },
      { href: "/warranty-claim", label: "Start a warranty claim" },
    ],
  },
  {
    href: "/guides",
    label: "Resources",
    children: [
      { href: "/get-a-quote", label: "Get a free quote" },
      { href: "/guides", label: "Install guides" },
      { href: "/price-guide", label: "Used engine & transmission price guide" },
      { href: "/repair-shops", label: "For repair shops" },
      { href: "/faq", label: "FAQ" },
      { href: "/ref", label: "Look up a Stock No." },
    ],
  },
  { href: "/contact", label: "Contact" },
];

/** Text and quote links that carry the Stock No. when the page is about one listing. */
const textHref = (stockNo?: string) => (stockNo ? smsForStock(stockNo) : smsWithBody("Hi, I need a part. My VIN is: "));
const plainTextHref = (stockNo?: string) => (stockNo ? smsForStock(stockNo) : SMS_HREF);
const quoteLink = (stockNo?: string) => (stockNo ? { href: `/get-a-quote?stock=${encodeURIComponent(stockNo)}`, rel: "nofollow" } : { href: "/get-a-quote" });

function TopBar({ stockNo }: { stockNo?: string }) {
  return (
    <div className="bg-ink text-[12.5px] text-white/70">
      <div className="mx-auto flex h-9 max-w-7xl items-center justify-between gap-4 px-4 md:px-6">
        <div className="no-scrollbar flex min-w-0 items-center gap-5 overflow-x-auto whitespace-nowrap">
          <span className="flex items-center gap-1.5"><TruckIcon className="size-3.5 text-gold-2" /> <b className="font-semibold text-white">Free shipping</b> to your repair shop</span>
          <span className="hidden items-center gap-1.5 sm:flex"><ShieldIcon className="size-3.5 text-gold-2" /> <b className="font-semibold text-white">{BUSINESS.warrantyAdj}</b> warranty</span>
          <span className="hidden items-center gap-1.5 md:flex"><span className="font-semibold text-white">VIN-matched</span> fitment before it ships</span>
        </div>
        <div className="hidden shrink-0 items-center gap-5 whitespace-nowrap lg:flex">
          <OpenStatus />
          <a href={`mailto:${BUSINESS.email}`} className="hover:text-white">{BUSINESS.email}</a>
          <a href={textHref(stockNo)} className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 font-semibold text-white hover:bg-white/15">
            <ChatIcon className="size-3.5 text-gold-2" /> Text {BUSINESS.smsDisplay}
          </a>
        </div>
      </div>
    </div>
  );
}

function Caret() {
  return (
    <svg viewBox="0 0 20 20" className="size-3.5 opacity-60 transition group-hover:rotate-180" fill="currentColor" aria-hidden>
      <path d="M5.3 7.3a1 1 0 0 1 1.4 0L10 10.6l3.3-3.3a1 1 0 1 1 1.4 1.4l-4 4a1 1 0 0 1-1.4 0l-4-4a1 1 0 0 1 0-1.4z" />
    </svg>
  );
}

export function Header({ stockNo }: { stockNo?: string }) {
  return (
    <header className="sticky top-0 z-40 shadow-[0_6px_24px_-16px_rgb(12_43_44/0.45)]">
      <TopBar stockNo={stockNo} />
      <div className="border-b-[3px] border-gold bg-white">
        <div className="mx-auto flex h-[68px] max-w-7xl items-center gap-4 px-4 md:px-6 lg:h-[76px] lg:gap-6">
          <Logo />
          <HeaderSearch className="hidden min-w-0 flex-1 md:flex" />
          <div className="ml-auto flex shrink-0 items-center gap-2 md:ml-0">
            <a href={TEL_HREF} className="hidden h-11 items-center gap-2.5 rounded-lg bg-ink px-4 text-white transition hover:bg-ink-3 sm:flex">
              <PhoneIcon className="size-4 text-gold-2" />
              <span className="leading-none">
                <span className="block text-[10.5px] font-medium uppercase tracking-wider text-white/60">Call us</span>
                <span className="block text-[14.5px] font-bold tabular-nums">{BUSINESS.phoneDisplay}</span>
              </span>
            </a>
            <a href={textHref(stockNo)} className="btn-gold !h-11 !px-3.5 text-sm sm:hidden" aria-label="Text us">
              <ChatIcon /> Text
            </a>
            <details className="group relative lg:hidden">
              <summary className="flex size-11 cursor-pointer list-none items-center justify-center rounded-lg border border-line text-ink [&::-webkit-details-marker]:hidden" aria-label="Menu">
                <svg viewBox="0 0 24 24" className="size-5 group-open:hidden" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M4 7h16M4 12h16M4 17h16" /></svg>
                <svg viewBox="0 0 24 24" className="hidden size-5 group-open:block" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg>
              </summary>
              <div className="absolute right-0 top-[52px] max-h-[75vh] w-[min(90vw,340px)] overflow-y-auto rounded-2xl border border-line bg-white p-2 shadow-lift">
                <HeaderSearch className="mb-2 flex md:hidden" compact />
                {NAV.map((n) => (
                  <div key={n.label}>
                    <Link href={n.href} className="block rounded-lg px-4 py-2.5 text-[15px] font-semibold text-ink hover:bg-paper">{n.label}</Link>
                    {n.children?.map((c) => (
                      <Link key={c.href + c.label} href={c.href} className="block rounded-lg py-2 pl-8 pr-4 text-[14px] text-steel hover:bg-paper hover:text-ink">{c.label}</Link>
                    ))}
                  </div>
                ))}
                <div className="mt-2 grid grid-cols-2 gap-2 border-t border-line p-2 pt-3">
                  <a href={TEL_HREF} className="btn-dark !h-11 text-sm"><PhoneIcon /> Call</a>
                  <a href={plainTextHref(stockNo)} className="btn-gold !h-11 text-sm"><ChatIcon /> Text</a>
                </div>
              </div>
            </details>
          </div>
        </div>
        <nav className="hidden border-t border-line lg:block" aria-label="Main">
          <div className="mx-auto flex h-12 max-w-7xl items-center gap-1 px-4 md:px-6">
            {NAV.map((n) =>
              n.children ? (
                <div key={n.label} className="group relative">
                  <Link href={n.href} className="flex h-12 items-center gap-1 rounded-md px-3.5 text-[14.5px] font-semibold text-ink/80 transition hover:text-gold-dark">
                    {n.label} <Caret />
                  </Link>
                  <div className="invisible absolute left-0 top-full z-50 w-[300px] translate-y-1 rounded-xl border border-line bg-white p-2 opacity-0 shadow-lift transition group-hover:visible group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100">
                    {n.children.map((c) => (
                      <Link key={c.href + c.label} href={c.href} className="block rounded-lg px-3.5 py-2.5 hover:bg-paper">
                        <span className="block text-[14.5px] font-semibold text-ink">{c.label}</span>
                        {c.note && <span className="block text-[12.5px] text-steel">{c.note}</span>}
                      </Link>
                    ))}
                  </div>
                </div>
              ) : (
                <Link key={n.label} href={n.href} className="flex h-12 items-center rounded-md px-3.5 text-[14.5px] font-semibold text-ink/80 transition hover:text-gold-dark">
                  {n.label}
                </Link>
              ),
            )}
            <Link {...quoteLink(stockNo)} className="ml-auto flex h-9 items-center gap-2 rounded-full border border-gold/40 bg-gold/5 px-4 text-[13.5px] font-bold text-gold-dark transition hover:bg-gold hover:text-ink">
              Free quote in minutes →
            </Link>
          </div>
        </nav>
      </div>
    </header>
  );
}

/** Floating call / text bar (bottom of the screen), like a dispatcher on standby. */
export function ContactDock({ stockNo }: { stockNo?: string }) {
  return (
    <div className="contact-dock pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center p-2.5 transition-transform duration-300 sm:bottom-3 sm:p-0">
      <div className="pointer-events-auto w-full max-w-[560px] rounded-2xl border border-white/10 bg-ink/95 p-2 text-white shadow-[0_20px_50px_-12px_rgb(0_0_0/0.6)] backdrop-blur">
        {/* Phone-hours line only on larger screens: on phones it made the dock cover too much of the page */}
        <div className="hidden px-2 pb-1.5 text-center text-[11.5px] text-white/60 sm:block">
          <OpenStatus className="justify-center" />
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          <a href={TEL_HREF} className="flex items-center justify-center gap-2 rounded-xl bg-white/8 px-2 py-2.5 transition hover:bg-white/15" data-track="call_click">
            <PhoneIcon className="size-4 text-gold-2" />
            <span className="leading-tight"><span className="block text-[13.5px] font-bold">Call</span><span className="hidden text-[10.5px] text-white/55 sm:block">{BUSINESS.phoneDisplay}</span></span>
          </a>
          <a href={textHref(stockNo)} className="flex items-center justify-center gap-2 rounded-xl bg-gold-grad px-2 py-2.5 text-ink transition hover:brightness-110" data-track="text_click">
            <ChatIcon className="size-4" />
            <span className="leading-tight"><span className="block text-[13.5px] font-bold">{stockNo ? "Text us" : "Text VIN"}</span><span className="hidden text-[10.5px] text-ink/70 sm:block">{BUSINESS.smsDisplay}</span></span>
          </a>
          <Link {...quoteLink(stockNo)} className="flex items-center justify-center gap-2 rounded-xl bg-white/8 px-2 py-2.5 transition hover:bg-white/15">
            <MailIcon className="size-4 text-gold-2" />
            <span className="leading-tight"><span className="block text-[13.5px] font-bold">Get quote</span><span className="hidden text-[10.5px] text-white/55 sm:block">Reply in minutes</span></span>
          </Link>
        </div>
      </div>
    </div>
  );
}

export function Footer({ stockNo }: { stockNo?: string }) {
  const col = "text-[14px] text-white/60 transition hover:text-white";
  return (
    <footer className="relative overflow-hidden bg-ink pb-28 text-white sm:pb-24">
      <div className="hazard h-2 opacity-90" />
      <div className="relative border-b border-white/10">
        <div className="grain pointer-events-none absolute inset-0" />
        <div className="relative mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-8 px-4 py-14 md:px-6">
          <div>
            <div className="text-[12px] font-bold uppercase tracking-[0.2em] text-gold-2">Free VIN fitment check</div>
            <h2 className="headline mt-2 max-w-2xl text-[2.4rem] leading-[1] sm:text-[3.2rem]">
              Have your VIN? <span className="text-gold-grad">We&apos;ll find your part.</span>
            </h2>
          </div>
          <div className="flex flex-wrap gap-3">
            <a href={textHref(stockNo)} className="btn-gold !h-[54px] !px-7"><ChatIcon /> Text {BUSINESS.smsDisplay}</a>
            <a href={TEL_HREF} className="btn-outline-light !h-[54px] !px-7"><PhoneIcon /> Call {BUSINESS.phoneDisplay}</a>
          </div>
        </div>
      </div>
      <div className="mx-auto max-w-7xl px-4 pb-8 pt-14 md:px-6">
        <div className="grid gap-12 sm:grid-cols-2 lg:grid-cols-[1.4fr_0.8fr_0.8fr_0.9fr_1.2fr]">
          <div>
            <Logo light />
            <p className="mt-5 max-w-sm text-[14.5px] leading-relaxed text-white/60">
              Inspected used engines and transmissions for cars, trucks and SUVs. Matched to your VIN, covered by a{" "}
              {BUSINESS.warrantyAdj} warranty and shipped free to your repair shop anywhere in the {BUSINESS.freeDeliveryArea}.
            </p>
          </div>
          <div>
            <h3 className="text-[12px] font-bold uppercase tracking-[0.16em] text-gold-2">Shop</h3>
            <ul className="mt-4 space-y-2.5">
              <li><Link href="/used-engines" className={col}>Used engines</Link></li>
              <li><Link href="/used-transmissions" className={col}>Used transmissions</Link></li>
              <li><Link href="/used-engines/code" className={col}>Engines by code</Link></li>
              <li><Link href="/used-transmissions/code" className={col}>Transmissions by code</Link></li>
              <li><Link href="/collections" className={col}>All collections</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="text-[12px] font-bold uppercase tracking-[0.16em] text-gold-2">Company</h3>
            <ul className="mt-4 space-y-2.5">
              <li><Link href="/about" className={col}>About us</Link></li>
              <li><Link href="/reviews" className={col}>Reviews</Link></li>
              <li><Link href="/our-process" className={col}>How it works</Link></li>
              <li><Link href="/repair-shops" className={col}>For repair shops</Link></li>
              <li><Link href="/guides" className={col}>Guides</Link></li>
              <li><Link href="/price-guide" className={col}>Price guide</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="text-[12px] font-bold uppercase tracking-[0.16em] text-gold-2">Support</h3>
            <ul className="mt-4 space-y-2.5">
              <li><Link href="/warranty" className={col}>Warranty</Link></li>
              <li><Link href="/warranty-claim" className={col}>Warranty claim</Link></li>
              <li><Link href="/shipping-returns" className={col}>Shipping &amp; returns</Link></li>
              <li><Link href="/faq" className={col}>FAQ</Link></li>
              <li><Link href="/contact" className={col}>Contact</Link></li>
              <li><Link href="/terms" className={col}>Terms &amp; SMS policy</Link></li>
              <li><Link href="/privacy" className={col}>Privacy</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="text-[12px] font-bold uppercase tracking-[0.16em] text-gold-2">Contact</h3>
            <ul className="mt-4 space-y-3 text-[14px] text-white/70">
              <li><a href={TEL_HREF} className="flex items-center gap-2.5 hover:text-white"><PhoneIcon className="size-4 text-gold-2" /> Call {BUSINESS.phoneDisplay}</a></li>
              <li><a href={plainTextHref(stockNo)} className="flex items-center gap-2.5 hover:text-white"><ChatIcon className="size-4 text-gold-2" /> Text {BUSINESS.smsDisplay}</a></li>
              <li><a href={`mailto:${BUSINESS.email}`} className="flex items-center gap-2.5 break-all hover:text-white"><MailIcon className="size-4 shrink-0 text-gold-2" /> {BUSINESS.email}</a></li>
              <li className="flex items-start gap-2.5"><PinIcon className="mt-0.5 size-4 shrink-0 text-gold-2" /> {ADDRESS_LINE}</li>
              <li className="pl-6.5 text-white/45">Calls {BUSINESS.hours}<br />Texts {BUSINESS.textHours}</li>
            </ul>
          </div>
        </div>
        <div className="mt-14 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-6 text-[12.5px] text-white/40">
          <span>© {new Date().getFullYear()} {BUSINESS.name}. All rights reserved.</span>
          <span>Secure checkout · Card details are handled by our payment processor, never stored by us.</span>
        </div>
      </div>
    </footer>
  );
}

export function PageShell({ children, stockNo }: { children: React.ReactNode; stockNo?: string }) {
  return (
    <>
      <Header stockNo={stockNo} />
      <main>{children}</main>
      <Footer stockNo={stockNo} />
      <ContactDock stockNo={stockNo} />
    </>
  );
}

/** Dark page header used on inner pages. */
export function PageHero({
  eyebrow,
  title,
  children,
  crumbs,
}: {
  eyebrow?: string;
  title: React.ReactNode;
  children?: React.ReactNode;
  crumbs?: { name: string; href: string }[];
}) {
  return (
    <section className="relative overflow-hidden bg-ink text-white">
      <div className="grain pointer-events-none absolute inset-0" />
      <div className="pointer-events-none absolute -right-40 -top-40 size-[520px] rounded-full bg-gold/15 blur-3xl" />
      <div className="relative mx-auto max-w-7xl px-4 pb-11 pt-9 md:px-6 md:pb-14">
        {crumbs && (
          <nav className="flex flex-wrap gap-1.5 text-[13px] text-white/50" aria-label="Breadcrumb">
            {crumbs.map((c, i) => (
              <span key={c.href + i} className="flex items-center gap-1.5">
                {i > 0 && <span className="text-white/25">/</span>}
                {i < crumbs.length - 1 ? <Link href={c.href} className="-my-3 inline-block py-3 hover:text-gold-light">{c.name}</Link> : <span className="text-white/80">{c.name}</span>}
              </span>
            ))}
          </nav>
        )}
        {eyebrow && <div className="mt-6 text-[12px] font-bold uppercase tracking-[0.2em] text-gold-2">{eyebrow}</div>}
        <h1 className="headline mt-3 max-w-4xl text-[2.6rem] leading-[0.98] sm:text-[3.4rem] md:text-[4rem]">{title}</h1>
        {children && <div className="mt-4 max-w-3xl text-[16.5px] leading-relaxed text-white/70">{children}</div>}
      </div>
      <div className="hairline-gold" />
    </section>
  );
}
