import { PolicyPage } from "@/components/policy-page";
import { ADDRESS_LINE, BUSINESS } from "@/lib/business";

export const metadata = {
  title: "Privacy Policy",
  description: `What information ${BUSINESS.name} collects when you request a quote, text us or order, how it's used, and the choices you have.`,
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <PolicyPage title="Privacy Policy" intro={`How ${BUSINESS.name} handles the information you share with us on ${BUSINESS.domain}, by phone and by text.`}>
      <h2>Information we collect</h2>
      <ul>
        <li><b>What you tell us:</b> your name, mobile number, email address, VIN or vehicle details, ZIP code and the messages you send us.</li>
        <li><b>Order details:</b> delivery address, the part you bought and how much you paid. Card payments are taken by our payment processor; we never receive or store your full card number.</li>
        <li><b>Website usage:</b> pages viewed, the site that referred you and ad-click identifiers, collected through cookies and analytics tools so we can see how people find and use the site. This data doesn&apos;t include your name or number.</li>
      </ul>

      <h2>How we use it</h2>
      <ul>
        <li>To find, quote and confirm the right part for your vehicle</li>
        <li>To contact you about your request by text, phone or email</li>
        <li>To process, ship and support your order, including warranty claims</li>
        <li>To keep our site secure and improve how it works</li>
      </ul>

      <h2>Text messages</h2>
      <p>
        We keep a record of your SMS consent (the wording you agreed to, the time and your browser) as required by phone carriers.
        Your mobile number and consent are <b>never sold, rented or shared with third parties or affiliates for marketing</b>. We share your
        number only with the providers that deliver our messages. Text STOP at any time to opt out.
      </p>

      <h2>Who we share information with</h2>
      <p>
        Only with companies that help us run the business: website hosting, text messaging, email, payments, freight carriers and software
        that helps our staff draft replies. They may use your information only to provide those services to us. We may also disclose
        information if the law requires it.
      </p>

      <h2>How long we keep it</h2>
      <p>We keep request and order records for as long as needed to support your order and warranty, and to meet tax and legal obligations. Website activity data is deleted after 90 days.</p>

      <h2>Your choices</h2>
      <p>Text STOP to stop texts. To see, correct or delete the information we hold about you, email {BUSINESS.email} and we&apos;ll respond within 30 days.</p>

      <h2>Contact</h2>
      <p>{BUSINESS.name}, {ADDRESS_LINE} · Call {BUSINESS.phoneDisplay} · Text {BUSINESS.smsDisplay} · {BUSINESS.email}</p>
    </PolicyPage>
  );
}
