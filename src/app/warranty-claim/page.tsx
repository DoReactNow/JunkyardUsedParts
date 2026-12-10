import type { Metadata } from "next";
import Link from "next/link";
import { BUSINESS, TEL_HREF, smsWithBody } from "@/lib/business";
import { PageHero, PageShell } from "@/components/site-chrome";
import { ChatIcon, PhoneIcon, MailIcon } from "@/components/icons";

export const metadata: Metadata = {
  title: "Start a Warranty Claim",
  description: `How to make a warranty claim on a used engine or transmission from ${BUSINESS.name}: what to send, and what happens next.`,
  alternates: { canonical: "/warranty-claim" },
};

const STEPS = [
  { t: "Contact us first", d: `Text ${BUSINESS.smsDisplay} or email ${BUSINESS.email} with your order reference (JU-…), your name and what's wrong. Please don't remove or take the part apart before we reply.` },
  { t: "Send the paperwork", d: "The installing shop's invoice, and receipts for the fluids and filters replaced at installation. A short video of the problem (noise, leak, slipping) helps us approve claims faster." },
  { t: "We review it", d: "A specialist reviews the claim, usually within one business day, and may ask your mechanic a few questions." },
  { t: "Pickup and replacement", d: "For an approved claim we arrange pickup of the faulty unit and ship a replacement at our cost. If we don't have a replacement, we refund you." },
];

export default function WarrantyClaimPage() {
  const sms = smsWithBody("Hi, I need to start a warranty claim. My order reference is: ");
  return (
    <PageShell>
      <PageHero crumbs={[{ name: "Home", href: "/" }, { name: "Warranty", href: "/warranty" }, { name: "Warranty claim", href: "#" }]} eyebrow="Warranty claim" title="Something Wrong With Your Part?">
        We&apos;re sorry. Here&apos;s exactly how to get it sorted. Claims are covered for {BUSINESS.warranty} from delivery under our <Link className="underline decoration-gold underline-offset-2" href="/warranty">warranty terms</Link>.
      </PageHero>
      <div className="mx-auto max-w-5xl px-4 py-14 md:px-6">
        <ol className="grid gap-4 md:grid-cols-2">
          {STEPS.map((s, i) => (
            <li key={s.t} className="card flex gap-4 p-6">
              <span className="headline grid size-11 shrink-0 place-items-center rounded-xl bg-gold-grad text-[20px] text-white">{i + 1}</span>
              <span><b className="block text-[17px]">{s.t}</b><span className="mt-1 block text-[14.5px] leading-relaxed text-steel">{s.d}</span></span>
            </li>
          ))}
        </ol>
        <div className="mt-10 grid gap-3 sm:grid-cols-3">
          <a href={sms} className="btn-gold !h-14"><ChatIcon /> Text {BUSINESS.smsDisplay}</a>
          <a href={TEL_HREF} className="btn-dark !h-14"><PhoneIcon /> Call {BUSINESS.phoneDisplay}</a>
          <a href={`mailto:${BUSINESS.email}?subject=${encodeURIComponent("Warranty claim")}`} className="btn-ghost !h-14"><MailIcon /> Email us</a>
        </div>
      </div>
    </PageShell>
  );
}
