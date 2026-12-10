import Link from "next/link";
import type { ReactNode } from "react";
import { BUSINESS } from "./business";

export type Guide = { slug: string; title: string; description: string; minutes: number; eyebrow: string; body: ReactNode };

const Tip = ({ children }: { children: ReactNode }) => (
  <div className="my-6 rounded-2xl border border-gold/40 bg-gold-light/15 px-5 py-4 text-[15px] text-ink/80">{children}</div>
);

export const GUIDES: Guide[] = [
  {
    slug: "used-engine-installation-checklist",
    eyebrow: "Installation",
    title: "Used engine pre-installation checklist",
    description: "What your mechanic should check and replace before a used engine goes in, so it runs right and the warranty stays valid.",
    minutes: 6,
    body: (
      <>
        <p>
          A used engine is only as good as its installation. Most failures in the first few weeks come from parts that were
          reused from the old engine, not from the replacement itself. Go through this list with your mechanic before you
          start the new engine.
        </p>
        <h2>Before it goes in</h2>
        <ul>
          <li><b>Confirm the match.</b> Compare the engine code, displacement and options with your VIN and the old engine.</li>
          <li><b>Inspect it on arrival.</b> Check the shipment for damage and note anything on the delivery receipt before you sign.</li>
          <li><b>Transfer what&apos;s needed.</b> Move over sensors, brackets and accessories that differ, and replace gaskets you disturb.</li>
          <li><b>Timing components.</b> On engines with a timing belt, replace the belt, tensioner and idler. It&apos;s cheap insurance.</li>
        </ul>
        <h2>Cooling system</h2>
        <ul>
          <li>Flush the radiator and heater core, or replace the radiator if the old engine overheated.</li>
          <li>Install a new thermostat and consider a new water pump and hoses.</li>
          <li>Fill with the coolant type your manufacturer specifies and bleed the air out.</li>
        </ul>
        <Tip>
          <b>Overheating is the number-one way to ruin a good engine.</b> If the old engine failed from overheating, find and fix the
          cause before the replacement goes in.
        </Tip>
        <h2>Oil and first start</h2>
        <ul>
          <li>Install a new oil filter and fill with fresh oil of the correct grade.</li>
          <li>Prime the oil system before the first start where the engine allows it.</li>
          <li>Check for leaks, warning lights and unusual noises, then recheck all fluid levels after the first drive.</li>
        </ul>
        <h2>Keep the paperwork</h2>
        <p>
          Keep receipts for the installation, fluids and parts you replaced. Our {BUSINESS.warrantyAdj} warranty asks for proof of
          a proper installation if you ever need to make a claim.
        </p>
      </>
    ),
  },
  {
    slug: "used-transmission-installation-checklist",
    eyebrow: "Installation",
    title: "Used transmission pre-installation checklist",
    description: "Cooler lines, fluid, torque converter and programming: the steps that decide whether a used transmission lasts.",
    minutes: 5,
    body: (
      <>
        <p>
          Transmissions are sensitive to contamination and fluid. Debris left in the cooler lines from the old unit is the most
          common reason a replacement fails early. These are the steps that matter.
        </p>
        <h2>Before installation</h2>
        <ul>
          <li><b>Confirm the match.</b> Check the transmission model, drive type (2WD, 4WD, AWD) and engine pairing against your VIN.</li>
          <li><b>Flush the cooler and lines.</b> Or replace them. Never reuse a contaminated cooler.</li>
          <li><b>Seat the torque converter fully.</b> A converter that isn&apos;t fully engaged can destroy the pump on startup.</li>
          <li>Inspect the mounts, crossmember and wiring connectors, and replace damaged parts.</li>
        </ul>
        <h2>Fluid</h2>
        <ul>
          <li>Use exactly the fluid type your manufacturer specifies. The wrong fluid can cause slipping and harsh shifts.</li>
          <li>Fill and check the level with the engine running and the transmission at operating temperature, following the factory procedure.</li>
        </ul>
        <Tip>
          <b>Many modern transmissions need programming.</b> After installation, the transmission control module may need a relearn or
          software update so it shifts correctly. Ask your shop to check.
        </Tip>
        <h2>Test drive</h2>
        <ul>
          <li>Check every gear, including reverse, and watch for slipping, flaring or delayed engagement.</li>
          <li>Recheck the fluid level and look for leaks after the drive.</li>
        </ul>
        <h2>Keep the paperwork</h2>
        <p>
          Keep the installation invoice and fluid receipts. They&apos;re required for a warranty claim under our{" "}
          {BUSINESS.warrantyAdj} warranty.
        </p>
      </>
    ),
  },
  {
    slug: "find-your-engine-code-from-your-vin",
    eyebrow: "Fitment",
    title: "How to find your engine code from your VIN",
    description: "Where to find your VIN, which digits tell you the model year and engine, and why it decides which part fits.",
    minutes: 4,
    body: (
      <>
        <p>
          Two vehicles of the same year and model can have different engines and transmissions. Your VIN (vehicle identification
          number) tells us exactly which ones yours came with, so it&apos;s the most reliable way to get the right part.
        </p>
        <h2>Where to find your VIN</h2>
        <ul>
          <li>The driver-side dashboard, visible through the bottom of the windshield.</li>
          <li>The sticker on the driver&apos;s door jamb.</li>
          <li>Your registration, title or insurance card.</li>
        </ul>
        <h2>What the digits mean</h2>
        <ul>
          <li><b>Digits 1–3</b> identify the manufacturer and country.</li>
          <li><b>Digits 4–8</b> describe the vehicle: model, body, restraint system and, for many makes, the engine.</li>
          <li><b>Digit 10</b> is the model year.</li>
          <li><b>Digits 11–17</b> are the plant and serial number.</li>
        </ul>
        <Tip>
          <b>For most Ford, GM and Chrysler vehicles, the 8th digit is the engine code.</b> Other makes put it elsewhere in digits
          4–8. That&apos;s why our listings say things like &quot;VIN F, 8th digit&quot;.
        </Tip>
        <h2>The easy way</h2>
        <p>
          Enter your VIN in the search on our home page. We decode it with the federal NHTSA database and show the parts that match
          your engine. Or text your VIN to {BUSINESS.smsDisplay} and a specialist will confirm the exact match for you.
        </p>
      </>
    ),
  },
  {
    slug: "used-vs-rebuilt-vs-remanufactured-engine",
    eyebrow: "Buying",
    title: "Used vs. rebuilt vs. remanufactured engines: which should you buy?",
    description: "What each term means, how they differ in price, mileage and warranty, and when a used OEM engine is the smart choice.",
    minutes: 5,
    body: (
      <>
        <p>
          When an engine or transmission fails, you have three ways to replace it: a used unit pulled from another vehicle, a
          rebuilt unit, or a remanufactured unit. They&apos;re often described as if they were the same thing. They aren&apos;t.
        </p>
        <h2>Used (also called salvage or junkyard)</h2>
        <p>
          A used engine is the original factory (OEM) engine from another vehicle, usually one that was wrecked. It isn&apos;t
          taken apart. It&apos;s checked, matched to your vehicle and sold with its mileage. It&apos;s usually the lowest-cost option,
          and because it&apos;s the same engine your vehicle left the factory with, fitment is straightforward when it&apos;s matched to
          your VIN.
        </p>
        <h2>Rebuilt</h2>
        <p>
          A rebuilt engine has been taken apart and had its worn or broken parts replaced, often by a local shop. How much gets
          replaced depends on who did the work, so two &quot;rebuilt&quot; engines can be very different. Ask exactly what was
          replaced and what the warranty covers.
        </p>
        <h2>Remanufactured</h2>
        <p>
          A remanufactured engine is fully taken apart, cleaned, machined back to factory specifications and reassembled with new
          wear parts, usually in a factory setting. It typically costs the most and comes with the longest warranty.
        </p>
        <h2>How to choose</h2>
        <ul>
          <li><b>Budget and the vehicle&apos;s value.</b> On an older or higher-mileage vehicle, a used engine often makes the most sense, because the repair shouldn&apos;t cost more than the vehicle is worth.</li>
          <li><b>Mileage.</b> A used engine with known, reasonable miles from a newer vehicle can outlast the rest of an older car.</li>
          <li><b>Warranty.</b> Compare what&apos;s covered (internal parts, labor, freight) and for how long, not just the length.</li>
          <li><b>Fitment.</b> Whatever you buy, match it to your VIN so the engine code, emissions equipment and sensors are right.</li>
        </ul>
        <Tip>
          Every used engine and transmission we sell is an OEM unit matched to your VIN before it ships, with a{" "}
          {BUSINESS.warrantyAdj} warranty and {BUSINESS.replacementDays}-day replacement at our cost. Text your VIN to{" "}
          {BUSINESS.smsDisplay} for options.
        </Tip>
      </>
    ),
  },
  {
    slug: "used-engine-warranty-explained",
    eyebrow: "Warranty",
    title: "Used engine warranty explained: what's covered and what voids it",
    description: "What a used engine or transmission warranty usually covers, the common exclusions, and the steps that keep your claim valid.",
    minutes: 5,
    body: (
      <>
        <p>
          A used engine or transmission warranty protects you if the part itself is defective. It doesn&apos;t usually cover the
          cost of installing it, and it can be voided by an installation that skips basic steps. Here&apos;s what to look for, using
          our own {BUSINESS.warrantyAdj} warranty as the example.
        </p>
        <h2>What&apos;s usually covered</h2>
        <ul>
          <li><b>Internal mechanical defects</b> that keep the part from working as designed.</li>
          <li><b>Engines:</b> the block, heads, crankshaft and internal moving parts.</li>
          <li><b>Transmissions:</b> the case and internal components.</li>
          <li><b>Freight</b> to pick up a covered part and deliver its replacement. With us that&apos;s at our cost, within {BUSINESS.replacementDays} days.</li>
        </ul>
        <h2>What&apos;s usually not covered</h2>
        <ul>
          <li>Labor, towing, fluids, rental cars and other costs of installing or removing the part.</li>
          <li>Damage from overheating, running low on oil or fluid, improper installation, or racing and commercial abuse.</li>
          <li>Bolt-on accessories such as sensors, belts, hoses, gaskets and seals.</li>
          <li>Parts taken apart or modified without the seller&apos;s written approval.</li>
        </ul>
        <h2>How to keep your warranty valid</h2>
        <ul>
          <li>Have a qualified mechanic install the part.</li>
          <li>Replace the oil, filter and coolant (engines) or fluid and filter (transmissions) at installation.</li>
          <li>Check the radiator, thermostat, water pump and torque converter, and replace them where needed.</li>
          <li>Keep every receipt. A claim usually asks for proof of a proper installation.</li>
        </ul>
        <Tip>
          Most early failures come from the cooling system or from parts reused from the old engine. Our{" "}
          <Link href="/guides/used-engine-installation-checklist">engine</Link> and{" "}
          <Link href="/guides/used-transmission-installation-checklist">transmission</Link> checklists cover what to replace. Full terms are
          on our <Link href="/warranty">warranty page</Link>.
        </Tip>
      </>
    ),
  },
  {
    slug: "what-mileage-is-good-for-a-used-engine",
    eyebrow: "Buying",
    title: "What mileage is good for a used engine or transmission?",
    description: "Why mileage matters, how to weigh it against age and price, and what to ask before you buy a used engine or transmission.",
    minutes: 4,
    body: (
      <>
        <p>
          Mileage is the first thing most buyers look at, and it matters. But a lower number isn&apos;t automatically a better
          engine, and the right mileage depends on the vehicle it&apos;s going into.
        </p>
        <h2>Match the mileage to the vehicle</h2>
        <ul>
          <li><b>Newer vehicles:</b> look for an engine with miles similar to or lower than the vehicle&apos;s, so the drivetrain wears evenly.</li>
          <li><b>Older vehicles:</b> an engine with moderate miles is often the best value. Paying more for very low miles rarely makes sense if the rest of the car is tired.</li>
        </ul>
        <h2>Mileage is one signal, not the only one</h2>
        <ul>
          <li><b>How it was driven and maintained matters as much as the number.</b> A well-kept engine with more miles can be a better buy than a neglected one with fewer.</li>
          <li><b>Ask for photos</b> of the actual unit, and ask how the mileage was determined.</li>
          <li><b>Check the warranty</b> so a defect is covered no matter what the odometer said.</li>
        </ul>
        <h2>Why lower miles cost more</h2>
        <p>
          Lower-mileage units are in higher demand, so they cost more. That&apos;s why we show several mileage options for many
          engines and transmissions, each with its own price, so you can pick the balance that fits your vehicle and budget.
        </p>
        <Tip>
          We tell you the actual miles on your unit before it&apos;s delivered, and every unit comes with a {BUSINESS.warrantyAdj}{" "}
          warranty. Text your VIN to {BUSINESS.smsDisplay} for priced options.
        </Tip>
      </>
    ),
  },
];
