import Link from "next/link";
import { PolicyPage } from "@/components/policy-page";
import { ADDRESS_LINE, BUSINESS } from "@/lib/business";

export const metadata = {
  title: "Terms of Sale & SMS Policy",
  description: `The terms that apply when you buy from ${BUSINESS.name}, and how our text messaging program works, including how to opt out.`,
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <PolicyPage title="Terms of Sale & SMS Policy" intro={`These terms apply to quotes and orders from ${BUSINESS.name} (“we”, “us”) through ${BUSINESS.domain}, by phone or by text.`}>
      <h2>1. Text messaging (SMS) program</h2>
      <p>
        <b>Program name:</b> {BUSINESS.name} Quotes. When you tick the consent box on one of our forms, or text us first at {BUSINESS.smsDisplay},
        you agree to receive text messages from {BUSINESS.name} about your parts request. These can include your quote, photos of a unit,
        up to three reminder messages, order and shipping updates, and warranty support.
      </p>
      <ul>
        <li>How often we text depends on your request.</li>
        <li>Message and data rates may apply.</li>
        <li>Automated messages are sent only between 10 AM and 8 PM Eastern time.</li>
        <li>Text <b>STOP</b> at any time to stop all messages. Text <b>HELP</b> for help, or contact {BUSINESS.email} or {BUSINESS.phoneDisplay}.</li>
        <li>Wireless carriers aren&apos;t responsible for delayed or undelivered messages.</li>
        <li>You don&apos;t have to agree to texts to buy from us.</li>
      </ul>

      <h2>2. Listings, quotes and prices</h2>
      <p>
        Listings show the unit&apos;s donor mileage and price, or say “Call for price” when we quote it on request. Photos are example photos unless marked otherwise. Prices and availability can
        change until your order is paid. Quotes sent by text or email are valid for the unit and price stated, subject to availability.
      </p>

      <h2>3. Fitment</h2>
      <p>
        We check every order against the VIN you give us before it ships. You&apos;re responsible for providing the correct VIN and for
        having the part installed by a qualified mechanic. If the unit doesn&apos;t match your VIN, we&apos;ll offer an alternative or a full refund before it ships.
      </p>

      <h2>4. Payment</h2>
      <p>
        Online payments are handled by our payment processor; we never see or store your full card number. For home delivery or
        Alaska and Hawaii, the delivery charge is quoted and agreed with you before the part ships.
      </p>

      <h2>5. Shipping and delivery</h2>
      <p>
        Parts ship by freight. Delivery times are estimates. Please inspect every delivery and note any damage on the receipt before signing.
        Details are on our <Link href="/shipping-returns">shipping &amp; returns</Link> page.
      </p>

      <h2>6. Warranty, returns and cancellations</h2>
      <p>
        Used parts carry the warranty described on our <Link href="/warranty">warranty page</Link>. Sales are final unless the part has a
        covered problem; we don&apos;t accept change-of-mind returns. We may cancel and fully refund an order before it ships if a part is
        unavailable or not as described.
      </p>

      <h2>7. Limitation of liability</h2>
      <p>
        To the fullest extent the law allows, our total liability for any part is limited to the price you paid for it. We aren&apos;t responsible
        for labor, towing, vehicle rental, lost time or income, or any other indirect or consequential costs.
      </p>

      <h2>8. General</h2>
      <p>
        These terms are governed by the laws of the State of Florida. If any part of them is found unenforceable, the rest still applies.
        We may update these terms; the version on this page when you place your order applies to that order.
      </p>
      <p>
        <b>{BUSINESS.name}</b>, {ADDRESS_LINE} · {BUSINESS.phoneDisplay} · {BUSINESS.email}
      </p>
    </PolicyPage>
  );
}
