import { test } from "node:test";
import assert from "node:assert/strict";
import { FACH_TOENE, fachTon, fachTonName, mitFachFarbe } from "./fach-farben.ts";

test("Farbauswahl: jeder Ton hat einen lesbaren Namen", () => {
  assert.deepEqual(
    FACH_TOENE.map((t) => fachTonName(t.name)),
    ["Farn", "Himbeere", "Stahl", "Moos", "Stein", "Kobalt", "Flieder", "Magenta"],
  );
});

test("Farbauswahl: gespeicherter Wert jedes Felds führt wieder auf dasselbe Feld", () => {
  for (const t of FACH_TOENE) assert.equal(fachTon(t.wert), t.name);
  // Kleinbuchstaben aus älteren Speicherungen
  assert.equal(fachTon("#e57693"), "himbeere");
});

test("Farbauswahl: alte freie Farbe markiert den nächsten Ton", () => {
  assert.equal(fachTon("#3E6FB0"), "kobalt");
  assert.equal(fachTon("#8A8A8A"), "stein");
});

test("mitFachFarbe: Fachfarbe an die Stelle, Gold raus; ohne Fach bleibt die Liste (FEA-186)", () => {
  const liste = [
    { name: "Gold", wert: "#d9a441" },
    { name: "Blau", wert: "#7c9fd8" },
    { name: "Rot", wert: "#e0654a" },
  ];
  assert.deepEqual(mitFachFarbe(liste, null, 0), liste);
  assert.deepEqual(mitFachFarbe(liste, "kein hex", 0), liste);
  assert.deepEqual(
    mitFachFarbe(liste, "#76CF8A", 0).map((f) => f.name),
    ["Fach", "Blau", "Rot"],
  );
  assert.deepEqual(
    mitFachFarbe(liste, "#76CF8A", 1).map((f) => f.name),
    ["Blau", "Fach", "Rot"],
  );
});
