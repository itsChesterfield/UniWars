import { test } from "node:test";
import assert from "node:assert/strict";
import { karteAus, schluesselwort } from "./karte-aus-markierung.ts";

test("schluesselwort: längster Fachbegriff, keine Füllwörter", () => {
  assert.equal(schluesselwort("Reliabilität ist die Messgenauigkeit eines Tests."), "Messgenauigkeit");
  assert.equal(schluesselwort("Daneben werden Nebengütekriterien wie Normierung unterschieden."), "Nebengütekriterien");
  assert.equal(schluesselwort("ja so ist es"), null);
});

test("schluesselwort: großes Wort am Satzanfang nur, wenn es keinen anderen Fachbegriff gibt", () => {
  assert.equal(schluesselwort("Plötzliche intensive Angst mit körperlichen Symptomen, die innerhalb von Minuten ihren Höhepunkt erreicht."), "Symptomen");
  assert.equal(schluesselwort("Agoraphobie ist häufig."), "Agoraphobie");
  assert.equal(schluesselwort("Kurz gesagt. Vermeidung hält die Angst aufrecht."), "Vermeidung");
});

test("karteAus: Notiz als Frage, sonst Lückentext", () => {
  assert.deepEqual(karteAus({ text: "Validität ist wichtig.", notiz: " Was ist Validität? " }), { vorderseite: "Was ist Validität?", rueckseite: "Validität ist wichtig." });
  const k = karteAus({ text: "Reliabilität ist die  Messgenauigkeit eines Tests.", notiz: null });
  assert.equal(k.vorderseite, "Ergänze: Reliabilität ist die …… eines Tests.");
  assert.equal(k.rueckseite, "Messgenauigkeit");
});
