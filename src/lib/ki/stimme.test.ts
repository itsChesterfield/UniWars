import { test } from "node:test";
import assert from "node:assert/strict";
import { STANDARD_STIMME, istVorleseStimme, stimmeFuer, stimmeLesen } from "./stimme.ts";

const IDS = { WEIBLICH: "lola", MAENNLICH: "arne" };

test("Stimme: Standard ist männlich, Unbekanntes wird zum Standard", () => {
  assert.equal(STANDARD_STIMME, "MAENNLICH");
  assert.equal(stimmeLesen(null), "MAENNLICH");
  assert.equal(stimmeLesen("quatsch"), "MAENNLICH");
  assert.equal(stimmeLesen("WEIBLICH"), "WEIBLICH");
  assert.equal(istVorleseStimme("MAENNLICH"), true);
  assert.equal(istVorleseStimme("maennlich"), false);
});

test("Stimme: Sprecher 1 ist die Wahl, Sprecher 2 die andere", () => {
  assert.equal(stimmeFuer("WEIBLICH", 1, IDS), "lola");
  assert.equal(stimmeFuer("WEIBLICH", 2, IDS), "arne");
  assert.equal(stimmeFuer("MAENNLICH", 1, IDS), "arne");
  assert.equal(stimmeFuer("MAENNLICH", 2, IDS), "lola");
});

test("Stimme: fehlt eine Stimme, spricht die vorhandene", () => {
  const nurLola = { WEIBLICH: "lola", MAENNLICH: undefined };
  assert.equal(stimmeFuer("MAENNLICH", 1, nurLola), "lola");
  assert.equal(stimmeFuer("WEIBLICH", 2, nurLola), "lola");
  assert.equal(stimmeFuer("WEIBLICH", 1, { WEIBLICH: undefined, MAENNLICH: undefined }), undefined);
});
