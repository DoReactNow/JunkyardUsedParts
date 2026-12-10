import Link from "next/link";
import { PageShell } from "@/components/site-chrome";
import { BUSINESS } from "@/lib/business";

export const metadata = { title: "Order received", robots: { index: false, follow: false } };

export default function Page() {
  return (
    <PageShell>
      <section className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="headline text-5xl">Order received. Thank you!</h1>
        <p className="mt-4 text-lg text-steel">
          Your payment is complete. Next, we check the unit against your VIN and text you to confirm, then send the freight tracking once it ships. We reply to texts {BUSINESS.textHours}. Need us sooner? Call {BUSINESS.phoneDisplay} or text {BUSINESS.smsDisplay}.
        </p>
        <Link href="/" className="btn-gold mt-8">Back to home</Link>
      </section>
    </PageShell>
  );
}
