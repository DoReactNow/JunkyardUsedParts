// Rules that decide what a listing says about itself. No database needed. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { checkedSpecs, specFacts } from "../src/lib/spec-sheet";
import { modelSlug, normalizeModel } from "../src/lib/models";

const aspiration = (spec: string) => Object.fromEntries(specFacts(spec, "Engine")).Aspiration;

test("a spec that says an engine has no turbo or supercharger is never labelled with one", () => {
  assert.equal(aspiration("2.5L, w/o turbo; AT (CVT), VIN C (6th digit, SOHC)"), undefined);
  assert.equal(aspiration("2.0L, without turbo"), undefined);
  assert.equal(aspiration("2.0L, non-turbo"), undefined);
  assert.equal(aspiration("(5.0L), w/o supercharged; (VIN D, 7th digit)"), undefined);
  assert.equal(aspiration("MT, w/o Twin Turbo"), undefined);
  assert.equal(aspiration("2.5L, turbo, VIN K"), "Turbocharged");
  assert.equal(aspiration("3.5L, twin turbo"), "Twin turbo");
  assert.equal(aspiration("3.8L, supercharged"), "Supercharged");
  assert.equal(aspiration("3.8L, w/o turbo; supercharged"), "Supercharged");
});

test("a body style that contradicts the factory spec is dropped", () => {
  assert.deepEqual(checkedSpecs({ "Vehicle Type": "Hatchback", Fuel: "Gasoline" }, "AT, (2.0L), Sdn"), { Fuel: "Gasoline" });
  assert.deepEqual(checkedSpecs({ "Vehicle Type": "Sedan" }, "AT, (2.0L), Sdn"), { "Vehicle Type": "Sedan" });
  assert.deepEqual(checkedSpecs({ "Vehicle Type": "Wagon" }, "2.5L"), { "Vehicle Type": "Wagon" });
});

test("model names drop a repeated make and catalog labels", () => {
  assert.equal(normalizeModel("Ram", "Ram 1500"), "1500");
  assert.equal(normalizeModel("Dodge", "Ram 1500"), "Ram 1500");
  assert.equal(normalizeModel("Ford", "Ford F450 Pickup"), "F450 Pickup");
  assert.equal(normalizeModel("Honda", "Accord used"), "Accord");
  assert.equal(normalizeModel("Ford", "Truck-F150 REMAN"), "F150");
  assert.equal(normalizeModel("Mini", "Cooper"), "Cooper");
  assert.equal(normalizeModel("BMW", "335Is"), "335is");
  assert.equal(normalizeModel("BMW", "328I GT Xdrive"), "328i GT xDrive");
  assert.equal(modelSlug("BMW", "328I GT Xdrive"), "328i-gt-xdrive");
});
