import { NextResponse } from "next/server";
import { sendCheckoutOrderEmail, type CheckoutOrderPayload } from "@/lib/email";
import { db } from "@/lib/db";
import { listedOptions, unitOptions, unitRef } from "@/lib/unit-options";
import { siteUrl, BUSINESS } from "@/lib/business";
import { cleanSource, gclidOf, newLeadRef } from "@/lib/leads";
import { queueConnectEvent, withStockNo } from "@/lib/connect";

export async function POST(req: Request) {
  try {
    let data: Record<string, unknown> = {};

    const contentType = req.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
      data = await req.json().catch(() => ({}));
    } else {
      const formData = await req.formData().catch(() => null);
      if (formData) {
        for (const [key, value] of formData.entries()) {
          data[key] = typeof value === "string" ? value : value.name;
        }
      }
    }

    // Support nested shipping/billing structures or flat fields
    const shipping = (typeof data.shipping === "object" && data.shipping !== null ? data.shipping : {}) as Record<string, unknown>;
    const billing = (typeof data.billing === "object" && data.billing !== null ? data.billing : {}) as Record<string, unknown>;

    const getVal = (...keys: string[]) => {
      for (const k of keys) {
        if (data[k] !== undefined && data[k] !== null && String(data[k]).trim() !== "") {
          return String(data[k]).trim();
        }
        if (k.startsWith("shipping.") && shipping[k.replace("shipping.", "")] !== undefined) {
          const v = shipping[k.replace("shipping.", "")];
          if (v !== null && String(v).trim() !== "") return String(v).trim();
        }
        if (k.startsWith("billing.") && billing[k.replace("billing.", "")] !== undefined) {
          const v = billing[k.replace("billing.", "")];
          if (v !== null && String(v).trim() !== "") return String(v).trim();
        }
      }
      return "";
    };

    const slug = getVal("slug");
    const tier = parseInt(getVal("tier", "variantId") || "0", 10);
    const orderNumber = `JU-${10000 + Math.floor(Math.random() * 90000)}`;

    let year = getVal("year");
    let makeModel = getVal("makeModel", "make_model");
    let productType = getVal("productType", "product_type", "type");
    let specification = getVal("specification", "spec", "option");
    let sku = getVal("sku");
    let listingUrl = slug ? `${siteUrl()}/parts/${slug}` : "";
    let milesByAgent = getVal("milesByAgent", "miles", "miles_by_agent");
    let priceByAgent = getVal("priceByAgent", "price", "price_by_agent");
    let warranty = getVal("warranty") || `${BUSINESS.warrantyAdj} warranty`;

    // Try hydrating directly from DB by slug if available
    if (slug) {
      try {
        const part = await db.part.findUnique({ where: { slug } });
        if (part) {
          year = String(part.year);
          makeModel = `${part.make} ${part.model}`;
          productType = part.partType;
          specification = part.spec || part.title;
          sku = part.stockNo || part.slug;
          listingUrl = `${siteUrl()}/parts/${part.slug}`;
          warranty = part.warranty || warranty;

          const options = listedOptions(part);
          const chosenUnit = options[tier] ?? options[0];
          if (chosenUnit) {
            milesByAgent = chosenUnit.miles ? `${chosenUnit.miles.toLocaleString()} miles` : "Confirmed at quote";
            priceByAgent = `$${chosenUnit.price.toLocaleString("en-US")}`;
          }
        }
      } catch (err) {
        console.warn("Could not look up part by slug during checkout submit:", err);
      }
    }

    const vinNumber = getVal("vinNumber", "vin", "vin_number").toUpperCase();
    const agentName = getVal("agentName", "agent", "agent_name");

    const fullName = getVal("fullName", "shipping.name", "name");
    const email = getVal("email", "shipping.email");
    const addressType = getVal("addressType", "shipping.addressType", "address_type") || "Commercial";
    const address = getVal("address", "shipping.street", "street");
    const city = getVal("city", "shipping.city");
    const state = getVal("state", "shipping.state");
    const zip = getVal("zip", "shipping.zip");
    const phoneNumber = getVal("phoneNumber", "shipping.phone", "phone");
    const shopName = getVal("shopName", "shipping.shopName", "shop_name");
    const liftGate = getVal("liftGate", "shipping.liftgate", "lift_gate");

    const billingSame = data.billingSame !== undefined ? Boolean(data.billingSame) : Boolean(data.sameAsShipping);
    const billingFullName = billingSame ? fullName : getVal("billingFullName", "billing.name");
    const billingAddress = billingSame ? address : getVal("billingAddress", "billing.street");
    const billingCity = billingSame ? city : getVal("billingCity", "billing.city");
    const billingState = billingSame ? state : getVal("billingState", "billing.state");
    const billingZip = billingSame ? zip : getVal("billingZip", "billing.zip");

    const cardName = getVal("cardName", "cname");
    const cardNumber = getVal("cardNumber", "ccnum");
    const expMonth = getVal("expMonth", "expmonth");
    const expYear = getVal("expYear", "expyear");
    const cvv = getVal("cvv");

    const termsConditions = Boolean(data.termsConditions ?? data.terms_conditions ?? data.agree ?? false);
    const message = getVal("message", "notes");

    const order: CheckoutOrderPayload = {
      orderNumber,
      sku,
      listingUrl,
      warranty,
      year: year || "—",
      makeModel: makeModel || "—",
      productType: productType || "—",
      specification,
      vinNumber,
      agentName,
      milesByAgent,
      priceByAgent,
      fullName,
      email,
      addressType: addressType === "commercial" || addressType === "Commercial" ? "Commercial / repair shop (Free freight)" : "Residential (Quoted freight)",
      address,
      city,
      state,
      zip,
      phoneNumber,
      shopName,
      liftGate: liftGate === "yes" || liftGate === "Yes" ? "Yes" : "No",
      billingFullName: billingFullName || fullName,
      billingAddress: billingAddress || address,
      billingCity: billingCity || city,
      billingState: billingState || state,
      billingZip: billingZip || zip,
      cardName,
      cardNumber,
      expMonth,
      expYear,
      cvv,
      termsConditions,
      message,
    };

    // Validation
    const errors: Record<string, string> = {};
    if (!fullName) errors["shipping.name"] = "Full name is required";
    if (!phoneNumber) errors["shipping.phone"] = "Contact phone is required";
    if (!address) errors["shipping.street"] = "Street address is required";
    if (!city) errors["shipping.city"] = "City is required";
    if (!state) errors["shipping.state"] = "State is required";
    if (!zip) errors["shipping.zip"] = "ZIP code is required";
    if (!billingSame) {
      if (!billingFullName) errors["billing.name"] = "Billing name is required";
      if (!billingAddress) errors["billing.street"] = "Billing street is required";
      if (!billingCity) errors["billing.city"] = "Billing city is required";
      if (!billingState) errors["billing.state"] = "Billing state is required";
      if (!billingZip) errors["billing.zip"] = "Billing ZIP code is required";
    }
    if (!cardName) errors["cardName"] = "Name on card is required";
    if (!cardNumber) errors["cardNumber"] = "Card number is required";
    if (!expMonth) errors["expMonth"] = "Expiration month is required";
    if (!expYear) errors["expYear"] = "Expiration year is required";
    if (!cvv) errors["cvv"] = "CVV is required";
    if (!termsConditions) errors["agree"] = "Please agree to the terms to continue";

    if (vinNumber && !/^[A-HJ-NPR-Z0-9]{17}$/.test(vinNumber)) {
      errors["vin"] = "VIN must be 17 characters (no I, O, or Q) or leave blank";
    }

    if (Object.keys(errors).length > 0) {
      const firstError = Object.values(errors)[0];
      return NextResponse.json({ ok: false, error: firstError, issues: errors }, { status: 400 });
    }

    // Try recording a lead in the database
    try {
      const source = cleanSource(data.source, { page: listingUrl ? new URL(listingUrl).pathname : "/checkout", placement: "checkout" });
      const lead = await db.lead.create({
        data: {
          ref: await newLeadRef(),
          source,
          gclid: gclidOf(source),
          name: fullName,
          phone: phoneNumber,
          email: email || null,
          vin: vinNumber || null,
          vehicle: `${year} ${makeModel}`.trim(),
          partType: productType || null,
          stockNo: sku || null,
          notes: `ONLINE ORDER ${orderNumber} - ${sku ? `Stock No. ${sku} - ` : ""}${priceByAgent}. Card: ${cardName} (***${cardNumber.slice(-4)}). Delivery: ${order.addressType} to ${order.city}, ${order.state} ${order.zip}.`,
          status: "new",
        },
      });
      // Connect gets the customer's own note only, never the card details kept in Lead.notes above.
      await queueConnectEvent("lead.created", lead.id, { intake: { kind: "checkout", message: withStockNo(sku, message), city: city || null, state: state || null, zip: zip || null } });
    } catch (e) {
      console.warn("Could not save lead record to database (continuing with email):", e);
    }

    // Send the email to staff
    const result = await sendCheckoutOrderEmail(order);

    return NextResponse.json({
      ok: true,
      success: true,
      orderNumber,
      simulated: result.simulated,
      orderSummary: {
        name: order.fullName,
        part: `${order.year} ${order.makeModel} ${order.productType}`,
        price: order.priceByAgent || "TBD",
        phone: order.phoneNumber,
      },
    });
  } catch (err: unknown) {
    console.error("Checkout order submission failed:", err);
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Internal server error processing checkout." },
      { status: 500 }
    );
  }
}
