// Connect lead sync: signing, payload (no card data) and the sync route's auth. Run: npm test
// These tests don't need a database.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { buildLeadPayload, connectConfig, signConnect, stripCardData, verifyConnectSignature, withStockNo } from "../src/lib/connect";

const SECRET = "a".repeat(64);

test("signature matches the contract format and verifies", () => {
  const body = '{"event":"lead.sync"}';
  const sig = signConnect(SECRET, 1700000000, body);
  assert.match(sig, /^sha256=[0-9a-f]{64}$/);
  // HMAC_SHA256(secret, "<timestamp>.<body>"), checked against Node's crypto directly
  assert.equal(sig, "sha256=" + createHmac("sha256", SECRET).update(`1700000000.${body}`).digest("hex"));
  const now = 1700000000 * 1000;
  assert.equal(verifyConnectSignature({ secret: SECRET, timestamp: "1700000000", signature: sig, body, now }), true);
  assert.equal(verifyConnectSignature({ secret: SECRET, timestamp: "1700000000", signature: sig.toUpperCase().replace("SHA256=", "sha256="), body, now }), true);
});

test("signature rejects tampering, wrong secret, missing headers and stale timestamps", () => {
  const body = '{"a":1}';
  const ts = "1700000000";
  const sig = signConnect(SECRET, ts, body);
  const now = 1700000000 * 1000;
  assert.equal(verifyConnectSignature({ secret: SECRET, timestamp: ts, signature: sig, body: '{"a":2}', now }), false);
  assert.equal(verifyConnectSignature({ secret: "b".repeat(64), timestamp: ts, signature: sig, body, now }), false);
  assert.equal(verifyConnectSignature({ secret: SECRET, timestamp: null, signature: sig, body, now }), false);
  assert.equal(verifyConnectSignature({ secret: SECRET, timestamp: ts, signature: null, body, now }), false);
  assert.equal(verifyConnectSignature({ secret: SECRET, timestamp: ts, signature: "sha256=abc", body, now }), false);
  assert.equal(verifyConnectSignature({ secret: SECRET, timestamp: ts, signature: sig, body, now: now + 301_000 }), false);
  assert.equal(verifyConnectSignature({ secret: SECRET, timestamp: ts, signature: sig, body, now: now - 301_000 }), false);
  assert.equal(verifyConnectSignature({ secret: SECRET, timestamp: ts, signature: sig, body, now: now + 299_000 }), true);
});

test("integration is off unless both settings are set", () => {
  assert.equal(connectConfig({}), null);
  assert.equal(connectConfig({ CONNECT_LEAD_WEBHOOK_URL: "https://x", CONNECT_LEAD_SECRET: "" }), null);
  assert.equal(connectConfig({ CONNECT_LEAD_WEBHOOK_URL: " ", CONNECT_LEAD_SECRET: SECRET }), null);
  assert.deepEqual(connectConfig({ CONNECT_LEAD_WEBHOOK_URL: "https://x", CONNECT_LEAD_SECRET: SECRET }), { url: "https://x", secret: SECRET });
});

test("stripCardData removes card numbers, CVV, expiry and the checkout card note", () => {
  const out = stripCardData("Please ship fast. Card: John Doe (***4242). card 4242 4242 4242 4242 cvv 123 exp 04/29 thanks")!;
  assert.doesNotMatch(out, /4242/);
  assert.doesNotMatch(out, /123/);
  assert.doesNotMatch(out, /04\/29/);
  assert.match(out, /Please ship fast/);
  assert.equal(stripCardData("Car is at a shop, can they install? Call 614-555-0123"), "Car is at a shop, can they install? Call 614-555-0123");
  assert.equal(stripCardData(""), null);
  assert.equal(stripCardData(null), null);
});

const row = {
  id: "clx9abc",
  ref: "JU-4K2P9Q",
  status: "new",
  name: "Sarah Collins",
  phone: "(614) 822-0123",
  email: "sarah@example.com",
  partType: "Transmission",
  vehicle: "2015 Honda Accord 2.4L",
  vin: null,
  assignedTo: null,
  followUpAt: null,
  createdAt: new Date("2026-11-24T15:01:00.000Z"),
  sourcePage: null as string | null,
  source: { placement: "checkout" },
};

test("lead payload maps fields per contract and never uses Lead.notes", () => {
  const withNotes = { ...row, notes: "ONLINE ORDER JU-12345 - $1,499. Card: Sarah (***4242)." } as typeof row;
  const p = buildLeadPayload(withNotes, { kind: "checkout", message: "Leave at the shop", city: "Columbus", state: "OH", zip: "43215" }, "https://junkyardusedparts.com");
  assert.deepEqual(p, {
    id: "clx9abc",
    ref: "JU-4K2P9Q",
    kind: "checkout",
    status: "new",
    name: "Sarah Collins",
    phone: "+16148220123",
    email: "sarah@example.com",
    partType: "Transmission",
    vehicle: "2015 Honda Accord 2.4L",
    vin: null,
    zip: "43215",
    state: "OH",
    city: "Columbus",
    message: "Leave at the shop",
    assignedTo: null,
    followUpAt: null,
    productUrl: null,
    adminUrl: "https://junkyardusedparts.com/admin/leads/clx9abc",
    createdAt: "2026-11-24T15:01:00.000Z",
  });
  const json = JSON.stringify(buildLeadPayload(withNotes, {}, "https://junkyardusedparts.com"));
  assert.doesNotMatch(json, /4242|ONLINE ORDER|Card/);
});

test("productUrl is included only when lead came from a product listing page", () => {
  const fromPart = buildLeadPayload(
    { ...row, sourcePage: "/parts/2015-honda-accord-transmission", source: { placement: "part-page" } },
    {},
    "https://junkyardusedparts.com/",
  );
  assert.equal(fromPart.productUrl, "https://junkyardusedparts.com/parts/2015-honda-accord-transmission");

  const fromCheckout = buildLeadPayload(
    { ...row, sourcePage: null, source: { placement: "checkout", page: "/parts/2015-honda-accord-transmission" } },
    {},
    "https://junkyardusedparts.com",
  );
  assert.equal(fromCheckout.productUrl, "https://junkyardusedparts.com/parts/2015-honda-accord-transmission");

  assert.equal(buildLeadPayload({ ...row, sourcePage: "/", source: { placement: "hero" } }, {}, "https://junkyardusedparts.com").productUrl, null);
  assert.equal(buildLeadPayload({ ...row, sourcePage: "/parts/options?year=2015&make=Honda", source: {} }, {}, "https://junkyardusedparts.com").productUrl, null);
  assert.equal(buildLeadPayload({ ...row, sourcePage: "/parts", source: {} }, {}, "https://junkyardusedparts.com").productUrl, null);
  assert.equal(buildLeadPayload({ ...row, sourcePage: null, source: { page: "/checkout" } }, {}, "https://junkyardusedparts.com").productUrl, null);
});

test("lead kind falls back to the lead's placement", () => {
  assert.equal(buildLeadPayload(row, {}, "https://x").kind, "checkout");
  assert.equal(buildLeadPayload({ ...row, source: { placement: "part-page" } }, {}, "https://x").kind, "quote");
  assert.equal(buildLeadPayload({ ...row, source: {} }, { kind: "quote" }, "https://x").kind, "quote");
});

test("lead payload strips card data that a customer typed into their note", () => {
  const p = buildLeadPayload(row, { kind: "checkout", message: "my card is 4111111111111111 cvv 999" }, "https://x");
  assert.doesNotMatch(p.message ?? "", /4111|999/);
});

test("sync route: off when not configured, 401 on bad or stale signature, 422 on bad body", async () => {
  const { POST } = await import("../src/app/api/connect/sync/route");
  const url = "http://localhost/api/connect/sync";
  const send = (body: string, headers: Record<string, string>) => POST(new Request(url, { method: "POST", body, headers }));

  delete process.env.CONNECT_LEAD_WEBHOOK_URL;
  delete process.env.CONNECT_LEAD_SECRET;
  assert.equal((await send("{}", {})).status, 404);

  process.env.CONNECT_LEAD_WEBHOOK_URL = "https://connect.example/api/hooks/leads/src_junkyardusedparts";
  process.env.CONNECT_LEAD_SECRET = SECRET;
  try {
    const body = JSON.stringify({ event: "lead.sync", lead: { id: "x", status: "quoted" }, notes: [] });
    const ts = String(Math.floor(Date.now() / 1000));
    assert.equal((await send(body, {})).status, 401);
    assert.equal((await send(body, { "X-Connect-Timestamp": ts, "X-Connect-Signature": signConnect("wrong", ts, body) })).status, 401);
    assert.equal((await send(body, { "X-Connect-Timestamp": ts, "X-Connect-Signature": signConnect(SECRET, ts, body + " ") })).status, 401);
    const old = String(Math.floor(Date.now() / 1000) - 600);
    assert.equal((await send(body, { "X-Connect-Timestamp": old, "X-Connect-Signature": signConnect(SECRET, old, body) })).status, 401);

    const bad = JSON.stringify({ event: "lead.sync", lead: { id: "x", status: "archived" } });
    assert.equal((await send(bad, { "X-Connect-Timestamp": ts, "X-Connect-Signature": signConnect(SECRET, ts, bad) })).status, 422);
    const notJson = "not json";
    assert.equal((await send(notJson, { "X-Connect-Timestamp": ts, "X-Connect-Signature": signConnect(SECRET, ts, notJson) })).status, 422);
  } finally {
    delete process.env.CONNECT_LEAD_WEBHOOK_URL;
    delete process.env.CONNECT_LEAD_SECRET;
  }
});

// ── Texts straight to the business number become leads (src/lib/inbound-rules.ts) ──
import { needsInboundLead } from "../src/lib/inbound-rules";

test("a first website text (no lead yet) needs a lead; an open lead absorbs later texts", () => {
  const now = Date.UTC(2026, 10, 24);
  const at = (daysAgo: number) => new Date(now - daysAgo * 86400_000);
  assert.equal(needsInboundLead([], now), true);
  for (const status of ["new", "contacted", "quoted"]) assert.equal(needsInboundLead([{ status, closedAt: null, updatedAt: at(1) }], now), false);
  // won in the last 7 days = post-sale chatter, no new lead
  assert.equal(needsInboundLead([{ status: "won", closedAt: at(2), updatedAt: at(2) }], now), false);
  // an old win or any lost lead texting again = a new lead
  assert.equal(needsInboundLead([{ status: "won", closedAt: at(30), updatedAt: at(30) }], now), true);
  assert.equal(needsInboundLead([{ status: "lost", closedAt: at(1), updatedAt: at(1) }], now), true);
});

test("inbound-text leads keep kind inbound_text on later updates", () => {
  const row = {
    id: "l1", ref: "JU-GHJKLM", status: "new", name: "(209) 256-1981", phone: "+12092561981", email: null, partType: null,
    vehicle: "2010 Volkswagen GTI", vin: null, assignedTo: null, followUpAt: null, createdAt: new Date(), source: { placement: "inbound_text" },
  };
  assert.equal(buildLeadPayload(row, {}, "https://x").kind, "inbound_text");
  assert.equal(buildLeadPayload(row, { kind: "inbound_text", message: "Hi, need an engine" }, "https://x").message, "Hi, need an engine");
});

// ── Only texts sent from the website count (greeting "Hi Junkyard Used Parts, " or a JU- reference) ──
import { mentionsWebsite, stockNosIn } from "../src/lib/inbound-rules";
import { SMS_HREF, smsForStock, smsWithBody, withGreeting } from "../src/lib/business";

test("every website text link starts with the Junkyard Used Parts greeting", () => {
  assert.equal(withGreeting("Hi, I need a part. My VIN is: "), "Hi Junkyard Used Parts, I need a part. My VIN is: ");
  assert.equal(withGreeting("Hi Junkyard Used Parts, I'm ordering"), "Hi Junkyard Used Parts, I'm ordering");
  assert.equal(withGreeting(""), "Hi Junkyard Used Parts, ");
  assert.equal(decodeURIComponent(SMS_HREF.split("body=")[1]), "Hi Junkyard Used Parts, ");
  assert.match(smsWithBody("Hi, I have a question: "), /^sms:\+19049024747\?&body=Hi%20Junkyard%20Used%20Parts%2C%20I%20have%20a%20question/);
});

test("website texts are recognised; direct texts are not", () => {
  assert.equal(mentionsWebsite("Hi Junkyard Used Parts, I need a part. My VIN is: 1HGCM82633A004352"), true);
  assert.equal(mentionsWebsite("Hi, I'm interested in the 2015 Volkswagen Tiguan engine (Stock No. JU-A4D9F8), delivery to my shop"), true);
  assert.equal(mentionsWebsite("found you on junkyardusedparts.com"), true);
  assert.equal(mentionsWebsite("Hi, I need a part. My VIN is: engine"), false);
  assert.equal(mentionsWebsite("Has this engine been tested to verify function?"), false);
  assert.equal(mentionsWebsite("call me back"), false);
});

test("stock numbers are read from texts however the customer types them", () => {
  assert.deepEqual(stockNosIn("Hi Junkyard Used Parts, I'm interested in Stock No. JU-A4D9F8: 2015 Tiguan"), ["JU-A4D9F8"]);
  assert.deepEqual(stockNosIn("stock no ju 1a2b3c or JU1A2B3C, also ju-abcdef."), ["JU-1A2B3C", "JU-ABCDEF"]);
  assert.deepEqual(stockNosIn("JU-1A2B3C-2"), ["JU-1A2B3C"]);
  // lead refs, order numbers and plain words are not stock numbers
  assert.deepEqual(stockNosIn("JU-GHJKLM JU-12345 ju decade ju facade"), []);
  assert.equal(mentionsWebsite("do you still have ju 1a2b3c"), true);
});

test("a listing's text link and the Connect message carry the Stock No.", () => {
  assert.equal(decodeURIComponent(smsForStock("JU-A4D9F8").split("body=")[1]), "Hi Junkyard Used Parts, I'm interested in Stock No. JU-A4D9F8. My VIN is: ");
  assert.equal(withStockNo("JU-A4D9F8", "Need it fast"), "Stock No. JU-A4D9F8. Need it fast");
  assert.equal(withStockNo("JU-A4D9F8", "about JU-A4D9F8"), "about JU-A4D9F8");
  assert.equal(withStockNo("JU-A4D9F8", null), "Stock No. JU-A4D9F8");
  assert.equal(withStockNo(null, null), null);
});

// ── VIN fitment rules (src/lib/vin-fit.ts) ──
import { fitOf, modelKey } from "../src/lib/vin-fit";

test("one model key per spelling", () => {
  assert.equal(modelKey("Chevrolet", "Truck-Silverado 1500 (1999 Up)"), "silverado1500");
  assert.equal(modelKey("Ram", "Truck 1500 Series"), "1500");
  assert.equal(modelKey("Dodge", "Ram 1500"), "1500");
  assert.equal(modelKey("Mazda", "Mazda3"), "3");
  assert.equal(modelKey("Mercedes-Benz", "C-Class"), "c");
  assert.equal(modelKey("Ford", "F-150"), modelKey("Ford", "F150"));
});

test("listings that contradict the VIN are ruled out; unknowns are left open", () => {
  const trans = (model: string, spec: string, make = "Honda") => ({ make, model, spec, partType: "Transmission" });
  const civic = { make: "Honda", model: "Civic", displacementL: "1.8", transmission: "Automatic 5-speed" };
  assert.ok(fitOf(civic, trans("Civic", "AT, 1.8L")));
  assert.equal(fitOf(civic, trans("Civic", "AT, 1.5L (hybrid, MX)")), null);
  assert.equal(fitOf(civic, trans("Civic", "MT, 1.8L")), null);
  assert.equal(fitOf(civic, trans("Accord", "AT, 1.8L")), null);

  const silverado = { make: "Chevrolet", model: "Silverado", series: "1500", displacementL: "5.3", drive: "4WD/4-Wheel Drive/4x4" };
  const chevy = (model: string, spec: string) => fitOf(silverado, trans(model, spec, "Chevrolet"));
  assert.equal(chevy("Truck-Silverado 1500 (1999 Up)", "AT, 5.3L, 4x4")?.exact, true);
  assert.equal(chevy("Truck-Silverado 1500 (1999 Up)", "AT, 5.3L, 4x2"), null);
  assert.notEqual(chevy("Silverado 2500 HD", "AT, 4x4")?.exact, true);

  const f150 = { make: "Ford", model: "F-150", vin: "1FTFW1EF5EFA12345", displacementL: "5.0" };
  const ford = (model: string, spec: string) => fitOf(f150, { make: "Ford", model, spec, partType: "Engine" });
  assert.ok(ford("F150", "5.0L (VIN F, 8th digit)"));
  assert.equal(ford("F150", "5.0L (VIN M, 8th digit)"), null);

  // short names: "IS" covers IS250, "GL" doesn't cover GLK350, Mazda 3 isn't a CX-30
  const fit = (make: string, want: string, have: string) => fitOf({ make, model: want }, trans(have, "AT", make));
  assert.ok(fit("Lexus", "IS", "IS250"));
  assert.ok(fit("Mercedes-Benz", "C-Class", "C300"));
  const c300 = { make: "Mercedes-Benz", model: "C-Class", trim: "C300" };
  assert.equal(fitOf(c300, trans("C Class", "204 Type, AT, C350, RWD", "Mercedes-Benz")), null);
  assert.ok(fitOf(c300, trans("C Class", "204 Type, AT, C300, RWD", "Mercedes-Benz")));
  assert.equal(fitOf({ make: "Lexus", model: "IS", trim: "250C" }, trans("IS250", "AT", "Lexus"))?.exact, true);
  assert.equal(fitOf({ make: "Dodge", model: "Ram", series: "1500" }, trans("Truck 1500 Series", "AT", "Ram"))?.exact, true);
  assert.equal(fit("Mercedes-Benz", "GL-Class", "GLK350"), null);
  assert.equal(fit("Mazda", "CX-30", "3"), null);
  assert.equal(fit("Jeep", "Grand Cherokee", "Cherokee"), null);
});
