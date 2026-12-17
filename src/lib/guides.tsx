import Link from "next/link";
import type { ReactNode } from "react";
import { BUSINESS } from "./business";

/** `seoTitle` is the short title for search results (the layout adds the business name); `title` is the heading. */
/**
 * `faq` is shown after the body as "Common questions" and marked up as FAQPage; answers are plain text.
 * `sources` lists the outside references the guide relies on.
 */
export type Guide = {
  slug: string; seoTitle: string; title: string; description: string; minutes: number; eyebrow: string; body: ReactNode;
  published?: string; updated?: string; faq?: [question: string, answer: string][]; sources?: { label: string; href: string }[];
};

/** When the guides went up (ISO date). Give a guide its own `updated` when its text changes. */
export const GUIDES_PUBLISHED = "2026-12-11";
export const guideDates = (g: Guide) => ({ published: g.published ?? GUIDES_PUBLISHED, updated: g.updated ?? g.published ?? GUIDES_PUBLISHED });

/** The answer-first opening paragraph: the whole answer in about 50 words, before the detail. */
const ShortAnswer = ({ children }: { children: ReactNode }) => (
  <p>
    <b>Short answer:</b> {children}
  </p>
);

const Note = ({ children }: { children: ReactNode }) => (
  <div className="my-6 rounded-2xl border border-gold/40 bg-gold-light/15 px-5 py-4 text-[15px] text-ink/80">{children}</div>
);

// From our priced listings on 2026-12-14: the 25th–75th percentile and the median. Update the date in the text too.
const MILES_BY_YEAR = [
  ["2020 and newer", "55,000–100,000", "77,000", "54,000–99,000", "75,000"],
  ["2015–2019", "68,000–107,000", "87,000", "61,000–102,000", "82,000"],
  ["2010–2014", "87,000–120,000", "102,000", "78,000–122,000", "98,000"],
  ["2005–2009", "96,000–127,000", "114,000", "96,000–151,000", "118,000"],
  ["2004 and older", "114,000–198,000", "146,000", "98,000–191,000", "136,000"],
];

export const GUIDES: Guide[] = [
  {
    slug: "replacement-engine-install-steps",
    updated: "2026-12-18",
    seoTitle: "How to Install a Replacement Engine",
    eyebrow: "Engine install",
    title: "Installing a replacement engine: the steps that protect the part and the warranty",
    description: "A step-by-step list for the shop doing the swap, and for owners who want to know what to ask: checks on arrival, parts to swap, cooling and oil prep, first start and the paperwork to keep.",
    minutes: 6,
    body: (
      <>
        <ShortAnswer>
          Check the engine code against your VIN the day it arrives. Then replace the thermostat, water pump and worn hoses, flush or
          replace the radiator, and fix whatever killed the old engine. Prime the oil before the first start, recheck fluids and leaks
          after the first drive, and keep every receipt.
        </ShortAnswer>
        <p>
          When a replacement engine fails early, the cause is rarely the block or the internals. It&apos;s usually something carried
          over from the old vehicle: a clogged radiator, a tired water pump, a dirty oil cooler or a sensor that was never right.
          Work through these steps in order and you remove most of that risk.
        </p>
        <Note>
          <b>Before you start: who installs it matters.</b> Our {BUSINESS.warrantyAdj} warranty only applies when a licensed repair shop
          or an ASE-certified technician does the install. If you do it yourself, the steps below still help, but the part won&apos;t be
          covered. Ask us in writing before anyone opens the engine, including the timing cover, valve covers or oil pan.
        </Note>

        <h2>1. Check the engine the day it arrives</h2>
        <ol>
          <li>Look the crate or pallet over before the driver leaves. Write any damage on the delivery receipt, then take photos.</li>
          <li>Set the replacement next to the old engine if you can. Compare the engine code, displacement, intake, sensor locations and wiring connectors.</li>
          <li>Confirm the code matches the one on your VIN. We match every unit to the VIN before it ships, but a second check costs nothing.</li>
        </ol>

        <h2>2. Decide what moves over and what gets replaced</h2>
        <p>Used engines usually come as a long block or with some accessories attached. Plan the swap before you start:</p>
        <ul>
          <li>Move over brackets, sensors and accessories that differ from the old engine.</li>
          <li>Use new gaskets and seals anywhere you separate a joint: intake, exhaust manifold, valve covers if disturbed, oil pan if removed.</li>
          <li>On a timing-belt engine, a new belt, tensioner and idler pulleys are worth doing now, because the labor is already half done. Text us first: we&apos;ll confirm in writing that the work won&apos;t affect your warranty.</li>
          <li>Look at the motor mounts. A collapsed mount stresses everything around it.</li>
        </ul>

        <h2>3. Get the cooling system right</h2>
        <p>Heat kills more replacement engines than anything else, so this step gets the most attention.</p>
        <ul>
          <li>Install a new thermostat. This is required for our warranty.</li>
          <li>Flush the radiator and heater core. If the old engine overheated, replace the radiator rather than flushing it.</li>
          <li>Replace the water pump and any soft, cracked or swollen hoses.</li>
          <li>Fill with fresh coolant of the type the manufacturer calls for, then bleed every air pocket out of the system.</li>
        </ul>
        <Note>
          <b>Know why the old engine died.</b> If it was a failed fan, a leaking hose or a blocked radiator, that same fault will go after
          the new engine. Fixing the original cause is a condition of our {BUSINESS.warrantyAdj} warranty.
        </Note>

        <h2>4. Oil and first start</h2>
        <ul>
          <li>Install a new oil filter and fill with fresh oil in the grade the manufacturer specifies.</li>
          <li>Build oil pressure before it fires, by disabling fuel or ignition and cranking, or with a pre-oiler.</li>
          <li>On first start, watch the oil pressure and temperature gauges and listen for knocks or ticks.</li>
          <li>Scan for trouble codes and fix sensor or wiring faults before the vehicle goes back on the road.</li>
        </ul>

        <h2>5. After the first drive</h2>
        <ul>
          <li>Let it cool, then recheck oil and coolant levels. Air works its way out and the coolant level often drops.</li>
          <li>Look underneath for leaks at every joint you touched.</li>
          <li>Many shops change the oil again after the first few hundred miles to flush out anything left from assembly.</li>
        </ul>

        <h2>6. File the paperwork</h2>
        <p>
          Keep the installer&apos;s invoice and receipts for the oil, filter, coolant and thermostat. A warranty claim needs them, and the
          install has to be done by a licensed shop or an ASE-certified technician. The full terms are on our{" "}
          <Link href="/warranty">warranty page</Link>.
        </p>
      </>
    ),
    faq: [
      [
        "Why do replacement engines fail early?",
        "Usually because of something carried over from the old vehicle, not the engine itself: a clogged radiator, a tired water pump, a dirty oil cooler or a faulty sensor. Overheating is the most common cause, which is why the cooling system needs the most attention during the swap.",
      ],
      [
        "Do I need a new thermostat with a used engine?",
        `Yes. A thermostat is cheap, an old one can stick and overheat the new engine, and a new thermostat is a condition of our ${BUSINESS.warrantyAdj} warranty.`,
      ],
      [
        "Can I install a used engine myself?",
        "You can, but our warranty only covers the part when a licensed repair shop or an ASE-certified technician does the install. If you do it yourself, follow the same steps and keep the receipts anyway.",
      ],
    ],
    sources: [{ label: "ASE (National Institute for Automotive Service Excellence): technician certification", href: "https://www.ase.com/" }],
  },
  {
    slug: "replacement-transmission-install-steps",
    updated: "2026-12-18",
    seoTitle: "Transmission Install Checklist",
    eyebrow: "Transmission install",
    title: "Installing a replacement transmission: a shop-floor checklist",
    description: "Fitment, cooler-line flushing, torque converter seating, the right fluid and programming: what to do so a used transmission keeps shifting.",
    minutes: 5,
    body: (
      <>
        <ShortAnswer>
          A used transmission lasts when it goes into a clean system. Match its code and drivetrain to your VIN, flush the cooler and
          lines until the fluid runs clean, seat the torque converter fully before bolting it up, fill with the exact factory fluid, and
          run any programming or relearn before the road test.
        </ShortAnswer>
        <p>
          A used transmission can give years of service, but it won&apos;t survive dirty fluid. When the old unit failed, it almost
          certainly sent metal and clutch material into the cooler and lines. If that debris reaches the replacement, it wears out
          fast. Everything below is about keeping the new unit clean, seated and correctly filled.
        </p>

        <h2>Fitment checks</h2>
        <div className="overflow-x-auto">
        <table>
          <thead>
            <tr>
              <th>Check</th>
              <th>Why it matters</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Transmission model and code</td>
              <td>Same-year vehicles often used more than one transmission.</td>
            </tr>
            <tr>
              <td>2WD, 4WD or AWD</td>
              <td>Output shafts, tail housings and transfer case mounting differ.</td>
            </tr>
            <tr>
              <td>Engine it bolts to</td>
              <td>Bellhousing pattern and gearing are tied to the engine.</td>
            </tr>
            <tr>
              <td>Connectors and sensors</td>
              <td>Speed sensors and harness plugs vary between versions.</td>
            </tr>
          </tbody>
        </table>
        </div>
        <p>We match each unit to your VIN before it ships. Compare it with the old transmission anyway before it goes under the vehicle.</p>

        <h2>Clean the cooling circuit</h2>
        <ul>
          <li>Flush the cooler and both cooler lines until the fluid runs clean. Our warranty requires it.</li>
          <li>If the cooler is built into the radiator and won&apos;t flush clean, replace the radiator or add an external cooler.</li>
          <li>Confirm flow through the lines after installation. A restricted cooler makes the transmission run hot.</li>
        </ul>

        <h2>Seat the torque converter</h2>
        <p>
          The converter has to engage the pump fully before the transmission goes in. On most units you&apos;ll feel it drop in two or
          three distinct steps as you turn it. Once the case is bolted up, there should be a small gap between the converter and the
          flexplate, and the converter should turn freely. Never use the bellhousing bolts to pull the transmission against the
          engine. If it won&apos;t sit flush by hand, the converter isn&apos;t seated, and forcing it will break the pump.
        </p>

        <h2>Fluid and filter</h2>
        <ul>
          <li>Install a new filter and use exactly the fluid the manufacturer specifies. Dropping the pan to change the filter is required and doesn&apos;t affect the warranty. A near match can cause slipping and harsh shifts.</li>
          <li>Follow the factory fill procedure. Many newer units have no dipstick and are checked at a fill plug at a set temperature.</li>
        </ul>

        <h2>Programming and relearn</h2>
        <p>
          Many electronically controlled transmissions need a scan tool afterward: a software update for the control module, an
          adaptive relearn, or both. Skip it and a good transmission can shift badly or set codes. Ask your shop to check before
          the first road test.
        </p>

        <h2>Road test and paperwork</h2>
        <ul>
          <li>Drive through every gear, including reverse and manual ranges. Watch for flares, slips, late engagement or shudder.</li>
          <li>Recheck the fluid level hot and look for leaks at the cooler lines and pan.</li>
          <li>Keep the install invoice plus receipts for the fluid, filter and cooler-line flush. A claim under our {BUSINESS.warrantyAdj} warranty needs them.</li>
        </ul>
      </>
    ),
    faq: [
      [
        "Do I have to flush the transmission cooler and lines?",
        "Yes. The failed transmission almost certainly sent metal and clutch material into the cooler and lines, and that debris will wear out the replacement. A flushed cooler and lines is also a condition of our warranty.",
      ],
      [
        "How do I know the torque converter is seated?",
        "On most units it drops in two or three distinct steps as you turn it. Once the case is bolted up there should be a small gap between the converter and the flexplate. If the transmission won't sit flush by hand, the converter isn't seated.",
      ],
      [
        "Does a used transmission need programming?",
        "Many electronically controlled transmissions do: a software update for the control module, an adaptive relearn, or both, done with a scan tool. Without it a good transmission can shift badly or set codes.",
      ],
    ],
    sources: [{ label: "ASE (National Institute for Automotive Service Excellence): technician certification", href: "https://www.ase.com/" }],
  },
  {
    slug: "vin-decoder-engine-code-lookup",
    updated: "2026-12-18",
    seoTitle: "Find Your Engine Code From the VIN",
    eyebrow: "Fitment",
    title: "Reading your VIN: how to look up the engine code before you order",
    description: "Where the 17-character VIN is printed, which positions give the year and engine, and how to double-check the engine before you buy a part.",
    minutes: 4,
    body: (
      <>
        <ShortAnswer>
          The engine code is in your VIN. On Ford, GM and Chrysler-family vehicles it&apos;s usually the 8th character; other makes code it
          somewhere in positions 4–8, which federal rules require to identify the engine type. The 10th character gives the model year.
          A free decoder or a parts specialist turns them into the exact engine.
        </ShortAnswer>
        <p>
          The make, model and year don&apos;t pin down which engine your vehicle has. One pickup can come with three or four engines
          and a couple of transmissions. The vehicle identification number (VIN) does, which is why we ask for it before quoting
          anything.
        </p>

        <h2>Step 1: Find the VIN</h2>
        <p>Every vehicle built since 1981 has a 17-character VIN. You can read it in any of these places:</p>
        <ul>
          <li>A small plate on the dashboard, seen through the lower driver-side corner of the windshield.</li>
          <li>The label on the driver&apos;s door frame.</li>
          <li>Your title, registration or insurance card.</li>
        </ul>
        <p>The letters I, O and Q never appear in a VIN, so if you think you see one, it&apos;s a 1 or a 0.</p>

        <h2>Step 2: Read the positions that matter</h2>
        <div className="overflow-x-auto">
        <table>
          <thead>
            <tr>
              <th>Position</th>
              <th>What it tells you</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>1–3</td>
              <td>Who built the vehicle and where</td>
            </tr>
            <tr>
              <td>4–8</td>
              <td>Model, body style, restraints and, on many makes, the engine</td>
            </tr>
            <tr>
              <td>9</td>
              <td>Check digit used to catch typos</td>
            </tr>
            <tr>
              <td>10</td>
              <td>Model year</td>
            </tr>
            <tr>
              <td>11</td>
              <td>Assembly plant</td>
            </tr>
            <tr>
              <td>12–17</td>
              <td>Production serial number</td>
            </tr>
          </tbody>
        </table>
        </div>

        <h3>The engine code</h3>
        <p>
          Federal rules (49 CFR Part 565) require positions 4–8 to identify the engine type, but let each manufacturer decide which
          character carries it. Ford, GM and Chrysler-family vehicles generally put the engine code in position 8. When a listing says &quot;8th digit
          L&quot;, for example, that&apos;s the character it&apos;s matching. Many other makes spread engine information across
          positions 4–8, so the character alone doesn&apos;t always tell you the engine. A decoder or a parts specialist fills in
          the gap. You can check yours in{" "}
          <a href="https://vpic.nhtsa.dot.gov/decoder/" rel="noopener" target="_blank">NHTSA&apos;s free VIN decoder</a>, which shows the
          engine size and cylinder count the manufacturer reported. It often doesn&apos;t name the transmission.
        </p>

        <h3>The model year</h3>
        <p>
          Position 10 uses digits for 2001–2009 (1 through 9) and letters from 2010 on: A is 2010, B is 2011, and so on. The letters
          I, O, Q, U and Z and the number 0 are skipped, so for example L is 2020, R is 2024 and T is 2026. The cycle repeats every 30
          years, which is why A also meant 1980.
        </p>

        <h2>Step 3: Confirm it on the engine itself</h2>
        <p>
          If the vehicle has had an engine swap, the VIN describes the original, not what&apos;s under the hood now. The emissions
          label under the hood lists the engine family and displacement, and many blocks have a code cast or stamped on them.
          Compare them with the VIN before you order.
        </p>

        <Note>
          <b>Let us do the decoding.</b> Text your VIN to {BUSINESS.smsDisplay} or call {BUSINESS.phoneDisplay}, and we&apos;ll
          confirm the engine or transmission that fits before anything ships. You can also start with a{" "}
          <Link href="/get-a-quote">quote request</Link>.
        </Note>
      </>
    ),
    faq: [
      [
        "Which digit of the VIN is the engine code?",
        "On most Ford, GM and Chrysler-family vehicles, the 8th. Other makes spread engine details across positions 4–8, so you need a decoder or the manufacturer's information to read it.",
      ],
      [
        "What does the 10th digit of the VIN mean?",
        "The model year. Digits 1–9 mean 2001–2009, and letters start at A for 2010, skipping I, O, Q, U and Z, so L is 2020 and T is 2026.",
      ],
      [
        "Can I find my transmission from the VIN?",
        "Often not. Federal rules require the VIN to identify the engine type, not the transmission, and NHTSA's decoder often doesn't name it. Text us the VIN and we'll confirm which transmission fits before anything ships.",
      ],
    ],
    sources: [
      { label: "49 CFR Part 565: Vehicle Identification Number requirements (eCFR)", href: "https://www.ecfr.gov/current/title-49/subtitle-B/chapter-V/part-565" },
      { label: "NHTSA vPIC: free VIN decoder", href: "https://vpic.nhtsa.dot.gov/decoder/" },
    ],
  },
  {
    slug: "used-rebuilt-remanufactured-engine-differences",
    updated: "2026-12-18",
    seoTitle: "Used vs Rebuilt vs Remanufactured",
    eyebrow: "Buying advice",
    title: "Used, rebuilt or remanufactured: comparing your engine replacement options",
    description: "How the three kinds of replacement engine differ in what's done to them, cost and warranty, and how to choose for your vehicle and budget.",
    minutes: 5,
    body: (
      <>
        <ShortAnswer>
          A used engine is the original factory engine from another vehicle, not opened up, and it costs the least. A rebuilt engine has
          been opened and repaired, to no fixed standard. A remanufactured engine is fully stripped and restored to factory spec with new
          wear parts; it costs the most and usually carries the longest warranty.
        </ShortAnswer>
        <p>
          Sellers use these three words loosely, and the difference affects what you pay and what you get. Here&apos;s what each one
          means, followed by a simple way to decide.
        </p>

        <h2>Side by side</h2>
        <div className="overflow-x-auto">
        <table>
          <thead>
            <tr>
              <th></th>
              <th>Used</th>
              <th>Rebuilt</th>
              <th>Remanufactured</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>What&apos;s done to it</td>
              <td>Removed from a donor vehicle and inspected, not opened up</td>
              <td>Opened and repaired, with failed or worn parts replaced</td>
              <td>Fully stripped, machined to factory spec, rebuilt with new wear parts</td>
            </tr>
            <tr>
              <td>Who does the work</td>
              <td>Salvage and recycling yards</td>
              <td>Varies widely, often a local machine or repair shop</td>
              <td>Usually a production facility</td>
            </tr>
            <tr>
              <td>Typical cost</td>
              <td>Lowest</td>
              <td>Middle, depending on how much was replaced</td>
              <td>Highest</td>
            </tr>
            <tr>
              <td>Typical warranty</td>
              <td>Shortest</td>
              <td>Varies by builder</td>
              <td>Longest</td>
            </tr>
          </tbody>
        </table>
        </div>

        <h2>What is a used engine?</h2>
        <p>
          A used engine is the original factory (OEM) unit from another vehicle, very often one retired after a collision rather than
          a mechanical failure. It has miles on it, and nobody has had it apart. You get factory parts and factory assembly, and when
          it&apos;s matched to your VIN it bolts in the way the original did.
        </p>

        <h2>What does &quot;rebuilt&quot; mean?</h2>
        <p>
          &quot;Rebuilt&quot; has no fixed standard. One shop may replace bearings, rings, gaskets and the oil pump. Another may only
          fix the part that broke. Ask for a written list of what was replaced and whether any machining was done.
        </p>
        <p>
          Federal rules don&apos;t settle it either. The FTC&apos;s guides for the used auto parts industry (16 CFR Part 20) list
          &quot;used,&quot; &quot;rebuilt&quot; and &quot;remanufactured&quot; side by side as ways to tell a buyer a part isn&apos;t
          new, and require sellers to say so clearly in ads and on invoices. They don&apos;t define the work behind each word.
        </p>

        <h2>What is a remanufactured engine?</h2>
        <p>
          Remanufacturing brings every critical dimension back to factory tolerance and replaces every wear part as a matter of
          course. That consistency is what you pay for. It makes the most sense on a newer or high-value vehicle you plan to keep for
          a long time.
        </p>

        <h2>Which one should you buy?</h2>
        <ol>
          <li><b>Start with what the vehicle is worth.</b> If a remanufactured engine costs close to the vehicle&apos;s value, a used engine is the practical repair.</li>
          <li><b>Consider how long you&apos;ll keep it.</b> For a work truck you need back on the road this month, a used unit with sensible miles is often enough.</li>
          <li><b>Read the warranty terms, not just the length.</b> Check who pays freight on a replacement and what voids the coverage.</li>
          <li><b>Match by VIN either way.</b> Engine code, emissions equipment and sensors all have to line up.</li>
        </ol>

        <Note>
          {BUSINESS.name} sells used OEM engines and transmissions, each matched to your VIN before it ships, with a{" "}
          {BUSINESS.warrantyAdj} parts warranty. Text your VIN to {BUSINESS.smsDisplay} for priced options.
        </Note>
      </>
    ),
    faq: [
      [
        "Is a remanufactured engine better than a used one?",
        "It's more consistent, because every wear part is replaced and every critical dimension is brought back to factory tolerance. It also costs the most. On an older vehicle, or one you won't keep long, a VIN-matched used engine is usually the better value.",
      ],
      [
        "Is rebuilt the same as remanufactured?",
        "Not necessarily. \"Rebuilt\" has no fixed standard: one shop replaces bearings, rings, gaskets and the oil pump, another fixes only what broke. Ask for a written list of the work before you buy.",
      ],
      [
        "Why is a used engine the cheapest option?",
        "Nobody has paid for labor or new parts to take it apart. It's the factory unit removed from a donor vehicle, very often one retired after a collision rather than a mechanical failure.",
      ],
    ],
    sources: [
      { label: "16 CFR Part 20: FTC Guides for the Rebuilt, Reconditioned and Other Used Automobile Parts Industry (eCFR)", href: "https://www.ecfr.gov/current/title-16/chapter-I/subchapter-B/part-20" },
    ],
  },
  {
    slug: "used-engine-transmission-warranty-guide",
    updated: "2026-12-18",
    seoTitle: "Used Engine Warranty Explained",
    eyebrow: "Warranty",
    title: "Used engine warranty: what it covers, what it doesn't, and how to make a claim",
    description: "A plain explanation of a used engine or transmission warranty: what's covered, the usual exclusions, the install rules and what happens when you report a problem.",
    minutes: 5,
    body: (
      <>
        <ShortAnswer>
          A used engine or transmission warranty covers the part, not the labor, fluids or towing, and only if it&apos;s installed
          properly. Ours runs {BUSINESS.warranty}. Report a covered defect within {BUSINESS.replacementDays} days of delivery and we pick
          up the unit and send a replacement at our cost, or refund you if we can&apos;t.
        </ShortAnswer>
        <p>
          A warranty on a used engine or transmission covers one thing: the part. It doesn&apos;t cover the cost of putting it in, and
          it depends on the part being installed properly. Below is how ours works. Most used-part warranties follow a similar
          pattern, so the same questions are worth asking anywhere.
        </p>

        <h2>What does a used engine warranty cover?</h2>
        <ul>
          <li><b>Length:</b> {BUSINESS.warranty} on the part.</li>
          <li><b>Covered:</b> internal mechanical defects in the engine or transmission you received.</li>
          <li><b>Not covered:</b> labor, fluids, towing and any other cost of removing or installing the part.</li>
          <li>
            <b>Early problems:</b> if you report a covered problem within {BUSINESS.replacementDays} days of delivery, we pick up the
            unit and send a replacement at our cost. If we can&apos;t find a replacement, we refund you.
          </li>
        </ul>

        <h2>What does the installer have to do?</h2>
        <p>Coverage depends on these. Give the list to your installer before work starts.</p>
        <ol>
          <li><b>Professional installation</b> by a licensed repair shop or an ASE-certified technician.</li>
          <li>
            <b>New fluids and filters at install.</b> Engines need new oil, an oil filter, coolant and a thermostat. Transmissions need
            new fluid, a new filter and a flushed cooler and lines.
          </li>
          <li><b>Fix whatever killed the old unit.</b> Most often that&apos;s the cooling system: radiator, fan, water pump or hoses.</li>
          <li><b>Keep the receipts</b> for the installation and the fluids and parts above.</li>
          <li><b>Don&apos;t take it apart</b> without our written OK. Opening a unit before we&apos;ve agreed to it ends the coverage.</li>
        </ol>

        <h2>What voids a used engine warranty?</h2>
        <ul>
          <li>Overheating, or running it low on oil or fluid.</li>
          <li>Installation mistakes, such as an unseated torque converter or a timing set up wrong.</li>
          <li>Racing, off-road abuse or modifications.</li>
        </ul>

        <h2>Is a return the same as a warranty claim?</h2>
        <p>
          The warranty is for defects. We don&apos;t take change-of-mind returns, so confirm the fit with us by VIN, and ask for photos of
          the exact unit if you want them, before you order.
        </p>

        <h2>How do you make a warranty claim?</h2>
        <ol>
          <li>Stop driving the vehicle so a small problem doesn&apos;t become a bigger one.</li>
          <li>Gather the install invoice and fluid receipts.</li>
          <li>
            Submit a <Link href="/warranty-claim">warranty claim</Link>, or call {BUSINESS.phoneDisplay}. We&apos;ll tell you what to
            check and arrange the pickup if the problem is covered.
          </li>
        </ol>

        <h2>Read the warranty before you buy</h2>
        <p>
          Under the FTC&apos;s rules for written warranties on consumer products costing more than $15, the terms have to be set out
          clearly in a single document (16 CFR Part 701), and the seller has to make them available before the sale (16 CFR Part 702).
          Ask for them, and check who pays freight on a replacement.
        </p>

        <Note>
          Most claims we see trace back to installation, not the part. The{" "}
          <Link href="/guides/replacement-engine-install-steps">engine install steps</Link> and{" "}
          <Link href="/guides/replacement-transmission-install-steps">transmission install checklist</Link> cover what to replace. Full
          terms are on the <Link href="/warranty">warranty page</Link>, and common questions are in the <Link href="/faq">FAQ</Link>.
        </Note>
      </>
    ),
    faq: [
      [
        "Does a used engine warranty cover labor?",
        "Ours doesn't, and most don't: the warranty covers the part. Labor, fluids, towing and any other cost of removing or installing it are not included.",
      ],
      [
        "Who has to install the engine for the warranty to apply?",
        "A licensed repair shop or an ASE-certified technician, with new fluids and filters (and a new thermostat for an engine, or a flushed cooler and lines for a transmission), and the receipts kept.",
      ],
      [
        "How long is the warranty on a used engine?",
        `Ours is ${BUSINESS.warranty} on the part. Covered problems reported within ${BUSINESS.replacementDays} days of delivery get a pickup and a replacement at our cost, or a refund if we can't find a replacement.`,
      ],
    ],
    sources: [
      { label: "16 CFR Part 701: Disclosure of written consumer product warranty terms (eCFR)", href: "https://www.ecfr.gov/current/title-16/chapter-I/subchapter-G/part-701" },
      { label: "16 CFR Part 702: Pre-sale availability of written warranty terms (eCFR)", href: "https://www.ecfr.gov/current/title-16/chapter-I/subchapter-G/part-702" },
    ],
  },
  {
    slug: "used-engine-mileage-buying-guide",
    updated: "2026-12-16",
    seoTitle: "How Many Miles Is Too Many for a Used Engine?",
    eyebrow: "Buying advice",
    title: "How many miles is too many? Judging mileage on a used engine or transmission",
    description:
      "No mileage is too many on its own. Compare a used engine or transmission with normal miles for its model year, then check the source and the price.",
    minutes: 6,
    body: (
      <>
        <p>
          <b>Short answer:</b> no single number is too many. Judge a used engine or transmission against units from the same model years.
          The typical engine we list has about 102,000 miles if it&apos;s from a 2010–2014 vehicle and about 87,000 if it&apos;s from
          2015–2019. A unit well above the normal range for its age should cost clearly less. Ideally, it also has no more miles than the
          vehicle it&apos;s going into.
        </p>

        <Note>
          <b>Key points</b>
          <ul>
            <li>Normal mileage depends on model year. Use the table below.</li>
            <li>Ask where the mileage figure comes from. A number with no source is a guess.</li>
            <li>Price falls as miles rise, so a higher-mileage unit can be good value in an older vehicle.</li>
          </ul>
        </Note>

        <h2>Normal mileage by model year</h2>
        <p>
          <b>Normal mileage</b> here means the range the middle half of our units fall in, so a quarter of units have fewer miles and a
          quarter have more. The <b>midpoint</b> is the median: half of units have more miles and half have fewer. The table uses every unit on our site with both a price and a mileage: about 30,500 engines and 34,000
          transmissions, counted on December 14, 2026.
        </p>
        <div className="overflow-x-auto">
        <table>
          <caption className="sr-only">Typical miles on used engines and transmissions by donor model year, December 2026</caption>
          <thead>
            <tr>
              <th>Model year</th>
              <th>Engines: normal range</th>
              <th>Engines: midpoint</th>
              <th>Transmissions: normal range</th>
              <th>Transmissions: midpoint</th>
            </tr>
          </thead>
          <tbody>
            {MILES_BY_YEAR.map((r) => (
              <tr key={r[0]}>{r.map((c) => <td key={c}>{c}</td>)}</tr>
            ))}
          </tbody>
        </table>
        </div>
        <p>How to read a quote against the table:</p>
        <ul>
          <li><b>Below the range:</b> a low-mileage unit for its age. Expect to pay more for it.</li>
          <li><b>Inside the range:</b> normal for its age. This is where most of the choice is.</li>
          <li><b>Above the range:</b> high for its age. Only worth taking if the price is clearly lower.</li>
        </ul>
        <p>
          <b>Example:</b> a 2012 engine with 140,000 miles is above the 87,000–120,000 normal range for 2010–2014, so expect it to cost
          less than lower-mileage engines from the same years. Compare quotes with the <Link href="/price-guide">price guide</Link> for
          your make.
        </p>

        <h2>Start with your vehicle, not the engine</h2>
        <p>Compare the unit&apos;s miles with the rest of the vehicle:</p>
        <ul>
          <li>
            <b>Late-model vehicle with low overall miles:</b> pick a unit with mileage close to or below the odometer reading, so the
            engine, transmission and suspension wear at about the same rate.
          </li>
          <li>
            <b>Older, high-mileage vehicle:</b> a mid-mileage unit is usually the best value. Very low miles cost more and can outlast
            the body, suspension and electrics around them.
          </li>
          <li><b>Work vehicle:</b> uptime matters most. Choose the unit you can get installed soonest at a mileage you&apos;re comfortable with.</li>
        </ul>

        <h2>Check where the mileage number came from</h2>
        <p>
          A mileage figure is only useful if it&apos;s real. The National Highway Traffic Safety Administration estimates that more than
          450,000 vehicles are sold each year with false odometer readings (
          <a href="https://www.nhtsa.gov/vehicle-safety/odometer-fraud" rel="noopener" target="_blank">NHTSA, Odometer Fraud</a>). For
          a used engine or transmission, that means asking how the figure was recorded. The mileage on our listings is the donor
          vehicle&apos;s odometer reading, and it&apos;s one of the main things that sets the price. Be wary of listings that say &ldquo;low miles&rdquo; without a
          number.
        </p>

        <h2>What mileage can&apos;t tell you</h2>
        <p>
          Two engines with the same miles can be in very different shape. Highway miles are gentler than stop-and-go or towing, and
          regular oil changes often matter as much as the odometer. Some used engines come from vehicles retired after a collision
          rather than for engine trouble, so it&apos;s worth asking how the donor vehicle came off the road. If you&apos;re weighing a used unit against a rebuilt
          one, see <Link href="/guides/used-rebuilt-remanufactured-engine-differences">used, rebuilt or remanufactured</Link>.
        </p>

        <h2>Questions to ask before you choose</h2>
        <ol>
          <li>What are the miles on this exact unit, and where did that number come from?</li>
          <li>Can I see photos of the actual unit? (We send photos of the exact unit on request.)</li>
          <li>
            Is it matched to my VIN, including the engine or transmission code? The{" "}
            <Link href="/guides/vin-decoder-engine-code-lookup">VIN guide</Link> shows how to find yours, and{" "}
            <a href="https://vpic.nhtsa.dot.gov/decoder/" rel="noopener" target="_blank">NHTSA&apos;s free VIN decoder</a> shows the
            engine your vehicle left the factory with.
          </li>
          <li>What does the <Link href="/guides/used-engine-transmission-warranty-guide">warranty</Link> cover, and for how long?</li>
        </ol>

        <h2>Price and mileage go together</h2>
        <p>
          Lower-mileage units cost more. In the same December 14, 2026 count, the midpoint
          asking price for a used engine fell with every mileage band:
        </p>
        <div className="overflow-x-auto">
        <table>
          <caption className="sr-only">Midpoint asking price of used engines by mileage, December 2026</caption>
          <thead>
            <tr>
              <th>Engine mileage</th>
              <th>Midpoint asking price</th>
            </tr>
          </thead>
          <tbody>
            <tr><td>Under 50,000</td><td>$3,840</td></tr>
            <tr><td>50,000–99,999</td><td>$2,699</td></tr>
            <tr><td>100,000–149,999</td><td>$1,920</td></tr>
            <tr><td>150,000 or more</td><td>$925</td></tr>
          </tbody>
        </table>
        </div>
        <p>
          Part of that gap is vehicle age: high-mileage units mostly come from older vehicles, which cost less anyway. The{" "}
          <Link href="/price-guide">price guide</Link> breaks prices down by make. When we have more than one unit for your vehicle, we
          quote the options so you can choose between miles and price. Delivery is free to repair shops in the{" "}
          {BUSINESS.freeDeliveryArea}, and home delivery is quoted by text.
        </p>

        <h2>Common questions</h2>
        <h3>Is 150,000 miles too many for a used engine?</h3>
        <p>
          It depends on the model year. For a 2004-or-older vehicle, 150,000 is close to normal: the midpoint is 146,000. For a 2015 or
          newer vehicle it&apos;s well above the normal range, so the price should reflect that. Across all years, engines with 150,000
          miles or more had a midpoint asking price of $925 in our December 2026 count.
        </p>
        <h3>Do transmissions follow the same rule?</h3>
        <p>
          Mostly. Used transmissions on our site have mileage close to engines of the same model years, though older transmissions vary
          more: for 2005–2009 the normal range runs up to 151,000 miles, against 127,000 for engines. Use the transmission columns, then
          weigh the price.
        </p>
        <h3>Is the lowest-mileage unit always the best choice?</h3>
        <p>
          No. It usually costs the most, and in an older vehicle it can outlast everything around it. A unit inside the normal range for
          its model year, matched to your VIN, is often the better buy.
        </p>

        <Note>
          Whatever mileage you pick, the part carries our {BUSINESS.warrantyAdj} warranty. Browse{" "}
          <Link href="/used-engines">used engines</Link> or <Link href="/used-transmissions">used transmissions</Link>, text your VIN to{" "}
          {BUSINESS.smsDisplay}, or <Link href="/get-a-quote">request a quote</Link> to see the options for your vehicle.
        </Note>
      </>
    ),
  },
];
